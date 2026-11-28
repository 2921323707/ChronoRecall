import MiniSearch from "minisearch";
import type {
  HistoryRecord,
  LLMSettings,
  RankedHistoryResult,
  SearchResponse,
} from "@/types";
import { parseIntentWithLLM } from "@/engine/intentParser";

function tokenizeBilingual(text: string): string[] {
  const capped = text.length > 260 ? text.slice(0, 260).toLowerCase() : text.toLowerCase();
  const tokens: string[] = [];

  const latin = capped.match(/[a-z0-9+#.-]{2,}/g);
  if (latin) tokens.push(...latin);

  const cjkSeqs = capped.match(/[\u4e00-\u9fa5]+/g);
  if (cjkSeqs) {
    for (const seq of cjkSeqs) {
      if (seq.length === 1) {
        tokens.push(seq);
      } else {
        for (let i = 0; i < seq.length - 1; i++) {
          tokens.push(seq.slice(i, i + 2));
        }
        if (seq.length <= 4) tokens.push(seq);
      }
    }
  }
  return tokens;
}

// Cached singleton MiniSearch index so repeated searches over the active window take < 5ms!
let cachedDatasetRef: HistoryRecord[] | null = null;
let cachedDatasetSig = "";
let cachedMiniSearch: MiniSearch<HistoryRecord> | null = null;

function createMiniSearchInstance(pool: HistoryRecord[]): MiniSearch<HistoryRecord> {
  const ms = new MiniSearch<HistoryRecord>({
    fields: ["title", "summary", "urlTokens", "domain"],
    storeFields: ["id"],
    tokenize: tokenizeBilingual,
    searchOptions: {
      boost: { title: 3.2, summary: 2.0, urlTokens: 1.6, domain: 1.5 },
      prefix: true,
      fuzzy: 0.15,
    },
  });
  ms.addAll(pool);
  return ms;
}

function getOrBuildFullIndex(records: HistoryRecord[]): MiniSearch<HistoryRecord> {
  const sig = `${records.length}_${records[0]?.id ?? ""}_${records[0]?.lastVisitTime ?? 0}`;
  if (cachedMiniSearch && (cachedDatasetRef === records || cachedDatasetSig === sig)) {
    return cachedMiniSearch;
  }
  cachedDatasetRef = records;
  cachedDatasetSig = sig;
  cachedMiniSearch = createMiniSearchInstance(records);
  return cachedMiniSearch;
}

export function matchesHourWindow(timestamp: number, hourRange?: [number, number]): boolean {
  if (!hourRange) return true;
  const h = new Date(timestamp).getHours();
  const [startH, endH] = hourRange;
  if (startH <= endH) {
    return h >= startH && h <= endH;
  }
  return h >= startH || h <= endH;
}

function formatClock(timestamp: number): string {
  const d = new Date(timestamp);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${min}`;
}

export async function executeNaturalLanguageSearch(
  rawQuery: string,
  allRecords: HistoryRecord[],
  settings: LLMSettings,
  now: number = Date.now(),
  onDemandOlderSliceLoader?: (startTime: number, endTime: number) => Promise<HistoryRecord[]>
): Promise<SearchResponse> {
  const t0 = performance.now();
  const q = rawQuery.trim();

  if (!q) {
    const recent = allRecords.slice(0, 30).map((record) => ({
      record,
      score: 100,
      matchReason: "最近浏览记录",
      matchedBadges: [record.domain],
    }));

    return {
      intent: {
        rawQuery: "",
        expandedTerms: [],
        coreTerms: [],
        usedLLM: false,
        engineLabel: "活跃窗口时间流",
      },
      results: recent,
      totalIndexed: allRecords.length,
      candidateCount: allRecords.length,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  // Stage 1: Parse intent
  const intent = await parseIntentWithLLM(q, settings, now);

  // Stage 1.5: If user's query explicitly mentions an older date outside the 7-day window, fetch ONLY that narrow slice on demand!
  let workingRecords = allRecords;
  let autoExpandedHistoryRange = false;

  if (
    onDemandOlderSliceLoader &&
    intent.startTime !== undefined &&
    settings.historyRangeDays > 0
  ) {
    const windowCutoff = now - settings.historyRangeDays * 86400 * 1000;
    if (intent.startTime < windowCutoff) {
      const olderSlice = await onDemandOlderSliceLoader(
        intent.startTime,
        intent.endTime ?? now
      );
      if (olderSlice.length > 0) {
        const mergedMap = new Map<string, HistoryRecord>();
        for (const r of olderSlice) mergedMap.set(r.id, r);
        for (const r of allRecords) mergedMap.set(r.id, r);
        workingRecords = Array.from(mergedMap.values());
        autoExpandedHistoryRange = true;
      }
    }
  }

  // Stage 2: Filter candidates by temporal constraints first
  const hasTimeFilter = intent.startTime !== undefined || intent.hourRange !== undefined;
  const strictTemporal = hasTimeFilter
    ? workingRecords.filter((rec) => {
        if (intent.startTime !== undefined && rec.lastVisitTime < intent.startTime) {
          return false;
        }
        if (intent.endTime !== undefined && rec.lastVisitTime > intent.endTime) {
          return false;
        }
        if (intent.hourRange && !matchesHourWindow(rec.lastVisitTime, intent.hourRange)) {
          return false;
        }
        return true;
      })
    : workingRecords;

  const usingSubset = hasTimeFilter && strictTemporal.length > 0 && strictTemporal.length < workingRecords.length;
  const candidatePool = strictTemporal.length > 0 ? strictTemporal : workingRecords;
  const strictTimeMatchedIds = hasTimeFilter ? new Set(strictTemporal.map((r) => r.id)) : new Set<string>();

  // Stage 3: Use cached MiniSearch index for full dataset, or lightweight index for small temporal slice
  const miniSearch =
    !usingSubset && workingRecords === allRecords
      ? getOrBuildFullIndex(allRecords)
      : createMiniSearchInstance(candidatePool);

  const searchQueryStr = [q, ...intent.expandedTerms].join(" ");
  const msHits = miniSearch.search(searchQueryStr);
  const msScoreMap = new Map<string, number>();
  const maxMs = msHits.length > 0 ? msHits[0].score || 1 : 1;
  for (const h of msHits) {
    msScoreMap.set(String(h.id), h.score / maxMs);
  }

  const isPureTimeQuery =
    intent.coreTerms.length === 0 ||
    intent.coreTerms.every((t) => /^(网页|记录|历史|页面|东西)$/.test(t));

  // Pre-lowercase expanded terms once outside loop!
  const qLower = q.toLowerCase();
  const preparedTerms = intent.expandedTerms
    .filter((t) => t.length >= 2)
    .map((orig) => ({
      orig,
      lower: orig.toLowerCase(),
      isDirect: qLower.includes(orig.toLowerCase()),
    }));

  // Optimization: When candidatePool is large (>800) and not a pure time query, only score records hit by MiniSearch or domain match!
  let recordsToScore = candidatePool;
  if (candidatePool.length > 800 && !isPureTimeQuery) {
    recordsToScore = candidatePool.filter(
      (rec) =>
        msScoreMap.has(rec.id) ||
        (intent.domains?.some((d) => rec.domain.includes(d.toLowerCase())) ?? false)
    );
  }

  const scored: RankedHistoryResult[] = [];

  for (const rec of recordsToScore) {
    const haystack = `${rec.title} ${rec.summary ?? ""} ${rec.urlTokens ?? ""} ${rec.domain}`.toLowerCase();
    const titleLower = rec.title.toLowerCase();

    const matchedDirect: string[] = [];
    const matchedExpanded: string[] = [];

    for (const pt of preparedTerms) {
      if (haystack.includes(pt.lower)) {
        if (pt.isDirect) {
          matchedDirect.push(pt.orig);
        } else {
          matchedExpanded.push(pt.orig);
        }
      }
    }

    const domainHit =
      intent.domains?.some((d) => rec.domain.toLowerCase().includes(d.toLowerCase())) ?? false;
    const msNorm = msScoreMap.get(rec.id) ?? 0;
    const inStrictTime = hasTimeFilter && strictTimeMatchedIds.has(rec.id);

    const hasSemanticSignal =
      msNorm > 0.08 || matchedDirect.length > 0 || matchedExpanded.length > 0 || domainHit;

    if (!hasSemanticSignal && !(isPureTimeQuery && inStrictTime)) {
      continue;
    }

    let rawScore = 42;
    rawScore += msNorm * 28;
    rawScore += Math.min(24, matchedDirect.length * 9);
    rawScore += Math.min(12, matchedExpanded.length * 3);
    if (domainHit) rawScore += 8;
    if (inStrictTime) rawScore += 12;
    if (matchedDirect.some((t) => titleLower.includes(t.toLowerCase()))) rawScore += 6;
    rawScore += Math.min(4, Math.log2((rec.visitCount || 1) + 1));

    const finalScore = Math.max(52, Math.min(99, Math.round(rawScore)));

    const reasonParts: string[] = [];
    const badges: string[] = [];

    if (inStrictTime) {
      const timeDesc = [intent.dateLabel, intent.hourLabel].filter(Boolean).join(" · ");
      reasonParts.push(`命中时间窗口（${formatClock(rec.lastVisitTime)}${timeDesc ? `，符合${timeDesc}` : ""}）`);
      if (intent.hourLabel) badges.push("时段吻合");
      else if (intent.dateLabel) badges.push("日期吻合");
    }

    if (domainHit) badges.push(rec.domain);

    if (matchedDirect.length === 0 && matchedExpanded.length > 0) {
      const topExp = Array.from(new Set(matchedExpanded)).slice(0, 3).join(" / ");
      reasonParts.push(`原标题未直含原词，通过跨语种/概念联想「${topExp}」精准召回`);
      badges.push("AI 概念联想");
    } else if (matchedDirect.length > 0 && matchedExpanded.length > 0) {
      const topHits = Array.from(
        new Set([...matchedDirect.slice(0, 2), ...matchedExpanded.slice(0, 2)])
      ).join(" / ");
      reasonParts.push(`匹配核心主题与关联语义「${topHits}」`);
      badges.push("语义高相关");
    } else if (matchedDirect.length > 0) {
      reasonParts.push(`标题与摘要直接命中关键词「${matchedDirect.slice(0, 3).join(" / ")}」`);
      badges.push("关键词命中");
    } else if (isPureTimeQuery && inStrictTime) {
      reasonParts.push("完全处于所查询的浏览时间段内");
    } else {
      reasonParts.push("基于正文摘要与 URL 路径词模糊召回");
    }

    scored.push({
      record: rec,
      score: finalScore,
      matchReason: reasonParts.join("；"),
      matchedBadges: badges.slice(0, 3),
    });
  }

  scored.sort((a, b) => b.score - a.score || b.record.lastVisitTime - a.record.lastVisitTime);
  let topResults = scored.slice(0, 25);

  if (intent.usedLLM && settings.enabled && topResults.length > 0) {
    topResults = await tryLLMRerank(q, topResults, settings);
  }

  return {
    intent,
    results: topResults,
    totalIndexed: workingRecords.length,
    candidateCount: candidatePool.length,
    elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
    autoExpandedHistoryRange,
  };
}

async function tryLLMRerank(
  query: string,
  candidates: RankedHistoryResult[],
  settings: LLMSettings
): Promise<RankedHistoryResult[]> {
  try {
    const shortlist = candidates.slice(0, 10);
    const endpoint = `${settings.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (settings.apiKey.trim()) {
      headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const payloadItems = shortlist.map((c, idx) => ({
      idx,
      title: c.record.title,
      domain: c.record.domain,
      visitedAt: new Date(c.record.lastVisitTime).toLocaleString("zh-CN"),
      summary: c.record.summary?.slice(0, 120) ?? "",
    }));

    const resp = await fetch(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              '你是历史记录重排助手。请根据用户查询对候选记录打分并给出一句话中文命中依据，输出严格 JSON：{"ranked": [{"idx": number, "score": number, "reason": string}]}，只保留真正相关的条目，按相关度降序。',
          },
          {
            role: "user",
            content: `查询: ${query}\n候选列表: ${JSON.stringify(payloadItems)}`,
          },
        ],
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) return candidates;
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return candidates;

    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed?.ranked) || parsed.ranked.length === 0) return candidates;

    const reranked: RankedHistoryResult[] = [];
    for (const r of parsed.ranked) {
      const item = shortlist[Number(r.idx)];
      if (!item) continue;
      reranked.push({
        ...item,
        score: Math.max(55, Math.min(99, Number(r.score) || item.score)),
        matchReason:
          typeof r.reason === "string" && r.reason.trim() ? r.reason.trim() : item.matchReason,
      });
    }
    return reranked.length > 0 ? reranked : candidates;
  } catch {
    return candidates;
  }
}
