import { db, loadSettings, syncChromeNativeHistory } from "@/db/historyDb";
import { extractDomain, extractUrlTokens, makeRecordId } from "@/db/seedData";

// Configure sidePanel to open when clicking the toolbar icon
if (typeof chrome !== "undefined" && chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(() => {});
}

chrome.runtime.onInstalled.addListener(() => {
  syncChromeNativeHistory().catch(() => {});
});

// Keep IndexedDB in sync with real-time page visits
if (typeof chrome !== "undefined" && chrome.history?.onVisited) {
  chrome.history.onVisited.addListener(async (item) => {
    if (!item.url || item.url.startsWith("chrome://") || item.url.startsWith("chrome-extension://")) {
      return;
    }
    const id = makeRecordId(item.url);
    const existing = await db.records.get(id);
    await db.records.put({
      id,
      url: item.url,
      title: item.title?.trim() || existing?.title || item.url,
      domain: extractDomain(item.url),
      lastVisitTime: item.lastVisitTime ?? Date.now(),
      visitCount: Math.max(item.visitCount ?? 1, (existing?.visitCount ?? 0) + 1),
      summary: existing?.summary,
      urlTokens: existing?.urlTokens || extractUrlTokens(item.url),
      source: existing?.source === "content" ? "content" : "chrome",
    });
  });
}

// Receive incremental page summaries extracted by content script
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CHRONO_PAGE_SUMMARY" && typeof message.url === "string") {
    (async () => {
      const settings = await loadSettings();
      if (!settings.enableIncrementalCapture) {
        sendResponse({ ok: false, skipped: "disabled" });
        return;
      }

      const lowerUrl = message.url.toLowerCase();
      if (settings.privacyBlacklist.some((rule) => rule && lowerUrl.includes(rule.toLowerCase()))) {
        sendResponse({ ok: false, skipped: "blacklisted" });
        return;
      }

      const id = makeRecordId(message.url);
      const existing = await db.records.get(id);
      await db.records.put({
        id,
        url: message.url,
        title: message.title?.trim() || existing?.title || message.url,
        domain: extractDomain(message.url),
        lastVisitTime: Date.now(),
        visitCount: (existing?.visitCount ?? 0) + 1,
        summary: typeof message.summary === "string" ? message.summary.slice(0, 360) : existing?.summary,
        urlTokens: extractUrlTokens(message.url),
        source: "content",
      });
      sendResponse({ ok: true });
    })().catch(() => sendResponse({ ok: false }));
    return true;
  }
  return false;
});
