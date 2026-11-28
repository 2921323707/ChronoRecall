import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  Clock3,
  Globe2,
  History,
  Layers,
  Maximize2,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  DEFAULT_LLM_SETTINGS,
  HISTORY_RANGE_OPTIONS,
  type AccentThemeId,
  type HistoryRangeDays,
  type HistoryRecord,
  type LLMSettings,
  type SearchResponse,
} from "@/types";
import {
  db,
  ensureSeedIfEmpty,
  loadRecordsForExplicitTimeSpan,
  loadRecordsInWindow,
  loadSettings,
  saveSettings,
  syncChromeNativeHistory,
} from "@/db/historyDb";
import { executeNaturalLanguageSearch } from "@/engine/searchEngine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandSearchIcon } from "@/components/workspace/BrandSearchIcon";
import { ChronoSearchComposer } from "@/components/workspace/ChronoSearchComposer";
import { CommandQuickSearch } from "@/components/workspace/CommandQuickSearch";
import { DateTimelineView } from "@/components/workspace/DateTimelineView";
import { HistoryResultCard } from "@/components/workspace/HistoryResultCard";
import { SettingsAndImportSheet } from "@/components/workspace/SettingsAndImportSheet";
import { cn } from "@/lib/utils";

interface HistoryWorkspaceAppProps {
  layoutMode: "fullpage" | "sidepanel";
}

export const HistoryWorkspaceApp: React.FC<HistoryWorkspaceAppProps> = ({
  layoutMode,
}) => {
  const isCompact = layoutMode === "sidepanel";

  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem("chrono_recall_theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [totalDbCount, setTotalDbCount] = useState<number>(0);
  const [isBackgroundSyncing, setIsBackgroundSyncing] = useState<boolean>(false);
  const [settings, setSettings] = useState<LLMSettings>(DEFAULT_LLM_SETTINGS);
  const [committedQuery, setCommittedQuery] = useState<string>("");
  const [aiMode, setAiMode] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<string>("ai-search");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchRes, setSearchRes] = useState<SearchResponse | null>(null);
  const [cmdkOpen, setCmdkOpen] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("chrono_recall_theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-accent",
      settings.accentTheme || "ocean"
    );
  }, [settings.accentTheme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const reloadWindowRecords = useCallback(async (rangeDays: HistoryRangeDays) => {
    const { windowRecords, totalDbCount: total } = await loadRecordsInWindow(rangeDays);
    setRecords(windowRecords);
    setTotalDbCount(total);
    return windowRecords;
  }, []);

  const runQuery = useCallback(
    async (
      q: string,
      currentRecords: HistoryRecord[],
      currentSettings: LLMSettings,
      useAi: boolean
    ) => {
      setIsSearching(true);
      try {
        if (!useAi && q.trim()) {
          const t0 = performance.now();
          const lower = q.trim().toLowerCase();
          const matched = currentRecords
            .filter(
              (r) =>
                r.title.toLowerCase().includes(lower) ||
                r.url.toLowerCase().includes(lower)
            )
            .slice(0, 30)
            .map((record) => ({
              record,
              score: 100,
              matchReason: `标题或网址字面包含「${q.trim()}」`,
              matchedBadges: ["字面匹配"],
            }));
          setSearchRes({
            intent: {
              rawQuery: q,
              expandedTerms: [q.trim()],
              coreTerms: [q.trim()],
              usedLLM: false,
              engineLabel: "字面关键词过滤",
            },
            results: matched,
            totalIndexed: currentRecords.length,
            candidateCount: currentRecords.length,
            elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
          });
        } else {
          const resp = await executeNaturalLanguageSearch(
            q,
            currentRecords,
            currentSettings,
            Date.now(),
            loadRecordsForExplicitTimeSpan
          );
          setSearchRes(resp);
        }
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loadedSettings = await loadSettings();
      if (cancelled) return;
      setSettings(loadedSettings);

      await ensureSeedIfEmpty();
      const initialWindow = await reloadWindowRecords(loadedSettings.historyRangeDays);
      if (cancelled) return;
      await runQuery("", initialWindow, loadedSettings, true);

      setTimeout(async () => {
        if (cancelled) return;
        setIsBackgroundSyncing(true);
        try {
          const syncedCount = await syncChromeNativeHistory(loadedSettings.historyRangeDays);
          if (!cancelled && syncedCount > 0) {
            const refreshed = await reloadWindowRecords(loadedSettings.historyRangeDays);
            await runQuery("", refreshed, loadedSettings, true);
          }
        } finally {
          if (!cancelled) setIsBackgroundSyncing(false);
        }
      }, 60);
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadWindowRecords, runQuery]);

  const handleSearchSubmit = async (targetQuery: string) => {
    setCommittedQuery(targetQuery);
    setActiveTab("ai-search");
    await runQuery(targetQuery, records, settings, aiMode);
  };

  const handleToggleAiMode = async (currentDraft: string) => {
    const nextAi = !aiMode;
    setAiMode(nextAi);
    setCommittedQuery(currentDraft);
    await runQuery(currentDraft, records, settings, nextAi);
  };

  const handleQuickRangeChange = async (nextDays: HistoryRangeDays) => {
    const nextSettings: LLMSettings = { ...settings, historyRangeDays: nextDays };
    setSettings(nextSettings);
    await saveSettings(nextSettings);

    setIsBackgroundSyncing(true);
    try {
      await syncChromeNativeHistory(nextDays);
      const updated = await reloadWindowRecords(nextDays);
      await runQuery(committedQuery, updated, nextSettings, aiMode);
    } finally {
      setIsBackgroundSyncing(false);
    }
  };

  const handleLiveAccentChange = async (accent: AccentThemeId) => {
    const nextSettings: LLMSettings = { ...settings, accentTheme: accent };
    setSettings(nextSettings);
    await saveSettings(nextSettings);
  };

  const handleSaveSettings = async (next: LLMSettings) => {
    const rangeChanged = next.historyRangeDays !== settings.historyRangeDays;
    await saveSettings(next);
    setSettings(next);

    let activeList = records;
    if (rangeChanged) {
      await syncChromeNativeHistory(next.historyRangeDays);
      activeList = await reloadWindowRecords(next.historyRangeDays);
    }
    await runQuery(committedQuery, activeList, next, aiMode);
  };

  const handleDeleteRecord = async (id: string) => {
    await db.records.delete(id);
    const updated = await reloadWindowRecords(settings.historyRangeDays);
    await runQuery(committedQuery, updated, settings, aiMode);
  };

  const openFullWorkspaceTab = () => {
    if (typeof chrome !== "undefined" && chrome.tabs?.create) {
      chrome.tabs.create({ url: chrome.runtime.getURL("history.html") });
    } else {
      window.open("./history.html", "_blank");
    }
  };

  const intent = searchRes?.intent;
  const hasParsedPills =
    intent &&
    intent.rawQuery.trim().length > 0 &&
    (intent.dateLabel ||
      intent.hourLabel ||
      (intent.domains && intent.domains.length > 0) ||
      intent.expandedTerms.length > 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Overlap-Proof Responsive Top Header Bar */}
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/95 backdrop-blur">
        <div
          className={cn(
            "mx-auto flex items-center justify-between gap-2",
            isCompact ? "px-3 py-2" : "max-w-5xl px-4 sm:px-6 py-2.5"
          )}
        >
          {/* Brand Area: Transparent Search Icon + Title */}
          <div className="flex items-center gap-2 min-w-0">
            <BrandSearchIcon className="h-5 w-5 text-primary" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-semibold text-sm tracking-tight truncate">
                  ChronoRecall
                </h1>
                {!isCompact && (
                  <Badge variant="secondary" className="text-xs font-normal hidden md:inline-flex">
                    AI 历史工作台
                  </Badge>
                )}
                {isBackgroundSyncing && (
                  <span className="hidden sm:inline text-xs text-muted-foreground font-mono animate-pulse">
                    同步中
                  </span>
                )}
              </div>
              {!isCompact && (
                <p className="hidden lg:block text-xs text-muted-foreground truncate">
                  默认极速加载近 {settings.historyRangeDays === 0 ? "全部" : `${settings.historyRangeDays} 天`}记录，查询更早日期词自动按需回溯
                </p>
              )}
            </div>
          </div>

          {/* Right Controls: No date selector in sidepanel mode; single clean row */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isCompact && (
              <Select
                value={String(settings.historyRangeDays)}
                onValueChange={(v) => handleQuickRangeChange(Number(v) as HistoryRangeDays)}
              >
                <SelectTrigger
                  data-testid="header-range-select"
                  className="hidden sm:flex h-8 w-[122px] text-xs px-2.5 gap-1.5"
                >
                  <CalendarRange className="h-3.5 w-3.5 text-primary shrink-0" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HISTORY_RANGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={String(opt.value)} className="text-xs">
                      {opt.shortLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {isCompact && (
              <Button
                variant="outline"
                size="icon"
                onClick={openFullWorkspaceTab}
                className="h-8 w-8 shrink-0"
                title="打开全屏历史工作台"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            )}

            <SettingsAndImportSheet
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onLiveAccentChange={handleLiveAccentChange}
              onDataChanged={async () => {
                const updated = await reloadWindowRecords(settings.historyRangeDays);
                await runQuery(committedQuery, updated, settings, aiMode);
              }}
              activeWindowCount={records.length}
              totalDbCount={totalDbCount}
              compactTrigger={isCompact}
            />

            <Button
              variant="ghost"
              size="icon"
              data-testid="theme-toggle-btn"
              onClick={() => setDark((d) => !d)}
              className="h-8 w-8 shrink-0"
              title="切换深浅色主题"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={cn(
          "mx-auto space-y-4 sm:space-y-5",
          isCompact ? "px-3 py-3" : "max-w-5xl px-4 sm:px-6 py-5"
        )}
      >
        <ChronoSearchComposer
          committedQuery={committedQuery}
          onSubmit={handleSearchSubmit}
          onOpenCommandPalette={() => setCmdkOpen(true)}
          isSearching={isSearching}
          compact={isCompact}
          aiMode={aiMode}
          onToggleAiMode={handleToggleAiMode}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-9 max-w-full overflow-x-auto">
              <TabsTrigger
                value="ai-search"
                data-testid="tab-ai-search"
                className="text-xs gap-1.5 px-2.5 sm:px-3"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>AI 检索</span>
              </TabsTrigger>
              <TabsTrigger
                value="date-timeline"
                data-testid="tab-date-timeline"
                className="text-xs gap-1.5 px-2.5 sm:px-3"
              >
                <History className="h-3.5 w-3.5 shrink-0" />
                <span>按日期 ({records.length})</span>
              </TabsTrigger>
            </TabsList>

            {searchRes && activeTab === "ai-search" && (
              <div
                data-testid="search-metrics-bar"
                className="font-mono text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1"
              >
                <span>{searchRes.intent.engineLabel}</span>
                {searchRes.autoExpandedHistoryRange && (
                  <Badge variant="outline" className="text-xs py-0 h-5 text-primary border-primary/40">
                    已自动跨出 {settings.historyRangeDays} 天回溯
                  </Badge>
                )}
                <span>·</span>
                <span>
                  命中 {searchRes.results.length}/{searchRes.totalIndexed}
                </span>
                <span>·</span>
                <span>{searchRes.elapsedMs}ms</span>
              </div>
            )}
          </div>

          <TabsContent value="ai-search" className="space-y-3 mt-0">
            {hasParsedPills && intent && (
              <div
                data-testid="parsed-intent-bar"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-secondary/35 px-3 py-2 text-xs"
              >
                <span className="font-medium text-muted-foreground flex items-center gap-1 mr-1">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  意图拆解：
                </span>

                {intent.dateLabel && (
                  <Badge variant="outline" className="gap-1 bg-card text-xs font-normal">
                    <CalendarDays className="h-3 w-3 text-primary" />
                    日期：{intent.dateLabel}
                  </Badge>
                )}

                {intent.hourLabel && (
                  <Badge variant="outline" className="gap-1 bg-card text-xs font-normal">
                    <Clock3 className="h-3 w-3 text-primary" />
                    时段：{intent.hourLabel}
                  </Badge>
                )}

                {intent.domains?.map((dom) => (
                  <Badge
                    key={dom}
                    variant="outline"
                    className="gap-1 bg-card font-mono text-xs font-normal"
                  >
                    <Globe2 className="h-3 w-3 text-primary" />
                    站点：{dom}
                  </Badge>
                ))}

                {intent.expandedTerms.slice(0, isCompact ? 5 : 9).map((term) => (
                  <span
                    key={term}
                    className="rounded-md bg-card px-2 py-0.5 text-xs text-muted-foreground border border-border/70"
                  >
                    {term}
                  </span>
                ))}
              </div>
            )}

            {searchRes && searchRes.results.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
                <p className="text-sm font-medium text-foreground">
                  当前范围（{settings.historyRangeDays === 0 ? "全部" : `最近 ${settings.historyRangeDays} 天`}）内未找到高度匹配的记录
                </p>
                <p className="text-xs text-muted-foreground">
                  {!aiMode
                    ? "当前处于「字面关键词过滤」模式，建议点击搜索框左下角开启「AI 语义解析」后重试！"
                    : settings.historyRangeDays > 0
                      ? "若要查找更久远且未带日期词的记录，可在顶部右上角将范围切换为「近 30 天 / 近 90 天 / 全部记录」。"
                      : "可尝试换一种印象词描述，或在右上角配置中导入 Google Takeout 历史归档。"}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {searchRes?.results.map((item) => (
                  <HistoryResultCard
                    key={item.record.id}
                    item={item}
                    showAiReason={Boolean(committedQuery.trim())}
                    compact={isCompact}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="date-timeline" className="mt-0">
            <DateTimelineView
              records={records}
              onDeleteRecord={handleDeleteRecord}
              compact={isCompact}
            />
          </TabsContent>
        </Tabs>
      </main>

      {cmdkOpen && (
        <CommandQuickSearch
          open={cmdkOpen}
          onOpenChange={setCmdkOpen}
          records={records}
          onSelectPresetQuery={(q) => {
            handleSearchSubmit(q);
          }}
        />
      )}
    </div>
  );
};
