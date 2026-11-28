import Dexie, { type Table } from "dexie";
import {
  DEFAULT_LLM_SETTINGS,
  type HistoryRangeDays,
  type HistoryRecord,
  type LLMSettings,
} from "@/types";
import {
  createSeedRecords,
  extractDomain,
  extractUrlTokens,
  makeRecordId,
} from "@/db/seedData";

export class ChronoRecallDB extends Dexie {
  records!: Table<HistoryRecord, string>;

  constructor() {
    super("ChronoRecallDB");
    this.version(1).stores({
      records: "id, url, domain, lastVisitTime, visitCount, source",
    });
  }
}

export const db = new ChronoRecallDB();

const SETTINGS_KEY = "chrono_recall_llm_settings_v1";
const SYNC_META_KEY = "chrono_recall_sync_meta_v2";
const DAY_MS = 86400 * 1000;

interface SyncMeta {
  lastSyncAt: number;
  coveredDays: number; // 0 means full 90d+ covered
}

export function isExtensionEnvironment(): boolean {
  return (
    typeof chrome !== "undefined" &&
    typeof chrome.history !== "undefined" &&
    typeof chrome.history.search === "function"
  );
}

function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { lastSyncAt: 0, coveredDays: -1 };
}

function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export async function loadSettings(): Promise<LLMSettings> {
  try {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const data = await chrome.storage.local.get(SETTINGS_KEY);
      if (data?.[SETTINGS_KEY]) {
        return { ...DEFAULT_LLM_SETTINGS, ...data[SETTINGS_KEY] };
      }
    }
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_LLM_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Fallback to defaults
  }
  return { ...DEFAULT_LLM_SETTINGS };
}

export async function saveSettings(settings: LLMSettings): Promise<void> {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
  }
}

/**
 * Fast IndexedDB B-tree range read: only loads records within the active rangeDays window!
 */
export async function loadRecordsInWindow(
  rangeDays: HistoryRangeDays
): Promise<{ windowRecords: HistoryRecord[]; totalDbCount: number }> {
  const totalDbCount = await db.records.count();
  if (rangeDays === 0) {
    const all = await db.records.orderBy("lastVisitTime").reverse().toArray();
    return { windowRecords: all, totalDbCount };
  }
  const cutoffMs = Date.now() - rangeDays * DAY_MS;
  const windowRecords = await db.records
    .where("lastVisitTime")
    .aboveOrEqual(cutoffMs)
    .reverse()
    .toArray();
  return { windowRecords, totalDbCount };
}

/**
 * Targeted on-demand slice fetch when a user's natural language query asks for a date
 * older than the default 7-day active window (e.g. "上个月底...").
 */
export async function loadRecordsForExplicitTimeSpan(
  startTime: number,
  endTime: number
): Promise<HistoryRecord[]> {
  if (isExtensionEnvironment()) {
    try {
      const nativeSlice = await chrome.history.search({
        text: "",
        startTime,
        endTime,
        maxResults: 5000,
      });
      if (nativeSlice.length > 0) {
        await upsertChromeItemsBatch(nativeSlice);
      }
    } catch {
      // ignore
    }
  }

  return db.records
    .where("lastVisitTime")
    .between(startTime, endTime, true, true)
    .reverse()
    .toArray();
}

async function upsertChromeItemsBatch(
  items: chrome.history.HistoryItem[]
): Promise<number> {
  const valid = items.filter(
    (item) =>
      item.url &&
      !item.url.startsWith("chrome://") &&
      !item.url.startsWith("chrome-extension://") &&
      !item.url.startsWith("edge://")
  );
  if (valid.length === 0) return 0;

  // Only look up existing keys for the batch (avoids reading whole DB!)
  const ids = valid.map((item) => makeRecordId(item.url!));
  const existingRows = await db.records.bulkGet(ids);
  const existingMap = new Map<string, HistoryRecord>();
  for (const row of existingRows) {
    if (row) existingMap.set(row.id, row);
  }

  const toUpsert: HistoryRecord[] = valid.map((item) => {
    const url = item.url!;
    const id = makeRecordId(url);
    const prev = existingMap.get(id);
    return {
      id,
      url,
      title: item.title?.trim() || prev?.title || url,
      domain: prev?.domain || extractDomain(url),
      lastVisitTime: item.lastVisitTime ?? prev?.lastVisitTime ?? Date.now(),
      visitCount: Math.max(item.visitCount ?? 1, prev?.visitCount ?? 1),
      typedCount: item.typedCount ?? prev?.typedCount ?? 0,
      summary: prev?.summary,
      urlTokens: prev?.urlTokens || extractUrlTokens(url),
      source: prev?.source === "content" ? "content" : "chrome",
    };
  });

  // Chunk writes so main thread never blocks
  const CHUNK_SIZE = 1000;
  for (let i = 0; i < toUpsert.length; i += CHUNK_SIZE) {
    await db.records.bulkPut(toUpsert.slice(i, i + CHUNK_SIZE));
  }
  return toUpsert.length;
}

/**
 * Incremental Chrome native history sync:
 * - Only pulls the delta since `lastSyncAt` if the requested `rangeDays` is already covered!
 * - Respects `rangeDays` (default 7 days) so initial install never freezes on 50,000 items.
 */
export async function syncChromeNativeHistory(
  rangeDays: HistoryRangeDays = 7,
  forceFullRange = false
): Promise<number> {
  if (!isExtensionEnvironment()) return 0;

  const now = Date.now();
  const meta = loadSyncMeta();
  const requestedDays = rangeDays === 0 ? 3650 : rangeDays;
  const alreadyCovered =
    !forceFullRange &&
    meta.lastSyncAt > 0 &&
    (meta.coveredDays === 0 || meta.coveredDays >= requestedDays);

  const startTime = alreadyCovered
    ? Math.max(0, meta.lastSyncAt - 5 * 60 * 1000) // fast delta of last few minutes!
    : rangeDays === 0
      ? 0
      : now - rangeDays * DAY_MS;

  const maxResults = alreadyCovered
    ? 2000
    : rangeDays === 7
      ? 5000
      : rangeDays === 14
        ? 10000
        : 30000;

  const items = await chrome.history.search({
    text: "",
    startTime,
    maxResults,
  });

  const count = await upsertChromeItemsBatch(items);

  saveSyncMeta({
    lastSyncAt: now,
    coveredDays:
      meta.coveredDays === 0 || rangeDays === 0
        ? 0
        : Math.max(meta.coveredDays, requestedDays),
  });

  return count;
}

export async function ensureSeedIfEmpty(): Promise<boolean> {
  const totalCount = await db.records.count();
  if (totalCount === 0 && !isExtensionEnvironment()) {
    const seeds = createSeedRecords(Date.now());
    await db.records.bulkPut(seeds);
    return true;
  }
  return false;
}

export async function injectDemoRecords(): Promise<number> {
  const seeds = createSeedRecords(Date.now());
  await db.records.bulkPut(seeds);
  return seeds.length;
}

export async function importTakeoutJson(jsonContent: string): Promise<number> {
  const parsed = JSON.parse(jsonContent);
  const rawList: Array<Record<string, unknown>> = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.["Browser History"])
      ? parsed["Browser History"]
      : [];

  if (rawList.length === 0) {
    throw new Error("未识别到有效的 Browser History 数组，请上传 Google Takeout History.json 或标准数组格式。");
  }

  const map = new Map<string, HistoryRecord>();
  let imported = 0;

  for (const entry of rawList) {
    const url = typeof entry.url === "string" ? entry.url : "";
    if (!url || url.startsWith("chrome://")) continue;

    const id = makeRecordId(url);
    const timeMs =
      typeof entry.time_usec === "number"
        ? Math.floor(entry.time_usec / 1000)
        : typeof entry.lastVisitTime === "number"
          ? entry.lastVisitTime
          : Date.now();

    const title =
      typeof entry.title === "string" && entry.title.trim()
        ? entry.title.trim()
        : url;

    const prev = map.get(id);
    if (prev) {
      prev.lastVisitTime = Math.max(prev.lastVisitTime, timeMs);
      prev.visitCount = (prev.visitCount || 1) + 1;
      if (!prev.title || prev.title === prev.url) prev.title = title;
    } else {
      map.set(id, {
        id,
        url,
        title,
        domain: extractDomain(url),
        lastVisitTime: timeMs,
        visitCount: typeof entry.visitCount === "number" ? entry.visitCount : 1,
        summary: typeof entry.summary === "string" ? entry.summary : undefined,
        urlTokens: extractUrlTokens(url),
        source: "takeout",
      });
    }
    imported++;
  }

  const rows = Array.from(map.values());
  const CHUNK_SIZE = 1500;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    await db.records.bulkPut(rows.slice(i, i + CHUNK_SIZE));
  }
  return imported;
}

export function getFaviconUrl(pageUrl: string): string {
  if (typeof chrome !== "undefined" && chrome.runtime?.id) {
    const u = new URL(chrome.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", pageUrl);
    u.searchParams.set("size", "32");
    return u.toString();
  }
  return "";
}
