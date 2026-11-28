import { describe, expect, it } from "vitest";
import { createSeedRecords } from "@/db/seedData";
import { parseIntentLocally } from "@/engine/intentParser";
import { executeNaturalLanguageSearch } from "@/engine/searchEngine";
import { DEFAULT_LLM_SETTINGS } from "@/types";

describe("ChronoRecall Natural Language History Search Engine", () => {
  const fixedNow = new Date("2026-11-27T22:00:00+08:00").getTime();
  const records = createSeedRecords(fixedNow);

  it("resolves '上周三半夜看过的那个画架构图的开源项目' including post-midnight wrap-around visits", async () => {
    const intent = parseIntentLocally("上周三半夜看过的那个画架构图的开源项目", fixedNow);
    expect(intent.hourRange).toEqual([22, 4]);
    expect(intent.domains).toContain("github.com");
    expect(intent.expandedTerms).toContain("excalidraw");

    const res = await executeNaturalLanguageSearch(
      "上周三半夜看过的那个画架构图的开源项目",
      records,
      DEFAULT_LLM_SETTINGS,
      fixedNow
    );

    expect(res.results.length).toBeGreaterThanOrEqual(2);
    const urls = res.results.map((r) => r.record.url);
    expect(urls).toContain("https://github.com/excalidraw/excalidraw");
    expect(urls).toContain("https://github.com/terrastruct/d2");
    expect(res.results[0].matchReason).toContain("时间窗口");
  });

  it("recalls database optimization article even when title lacks literal '慢查询'", async () => {
    const res = await executeNaturalLanguageSearch(
      "上个月底查过的数据库慢查询索引优化文章",
      records,
      DEFAULT_LLM_SETTINGS,
      fixedNow
    );

    expect(res.results.length).toBeGreaterThanOrEqual(2);
    expect(res.results[0].record.url).toContain("mysql-bplus-tree-index-tuning");
    expect(res.results[0].record.title).not.toContain("慢查询");
    expect(res.results[0].score).toBeGreaterThanOrEqual(80);
  });

  it("recalls 21st.dev component registry for recent React AI input query", async () => {
    const res = await executeNaturalLanguageSearch(
      "前几天收藏过的 React AI 输入框组件库网站",
      records,
      DEFAULT_LLM_SETTINGS,
      fixedNow
    );

    expect(res.results.length).toBeGreaterThanOrEqual(1);
    expect(res.results[0].record.domain).toBe("21st.dev");
  });

  it("recalls archived >90 day Takeout history records via natural language", async () => {
    const res = await executeNaturalLanguageSearch(
      "三个月前看过的分布式一致性 Raft 架构文章",
      records,
      DEFAULT_LLM_SETTINGS,
      fixedNow
    );

    expect(res.results.length).toBeGreaterThanOrEqual(1);
    expect(res.results[0].record.source).toBe("takeout");
    expect(res.results[0].record.domain).toBe("martinfowler.com");
  });

  it("auto-expands beyond default 7-day window when query explicitly asks for older dates and searches 5,000 items fast", async () => {
    const recentOnly = records.filter(
      (r) => r.lastVisitTime >= fixedNow - 7 * 86400 * 1000
    );
    const res = await executeNaturalLanguageSearch(
      "上个月底查过的数据库慢查询索引优化文章",
      recentOnly,
      { ...DEFAULT_LLM_SETTINGS, historyRangeDays: 7 },
      fixedNow,
      async (start, end) =>
        records.filter((r) => r.lastVisitTime >= start && r.lastVisitTime <= end)
    );

    expect(res.autoExpandedHistoryRange).toBe(true);
    expect(res.results[0].record.url).toContain("mysql-bplus-tree-index-tuning");

    // Benchmark cached index over 5,000 synthetic history items
    const bulk = Array.from({ length: 5000 }, (_, i) => ({
      id: `synth_${i}`,
      url: `https://example.com/docs/page-${i}`,
      title: `前端工程化构建流水线文档章节 #${i}`,
      domain: "example.com",
      lastVisitTime: fixedNow - i * 60000,
      visitCount: 1,
      urlTokens: `example com docs page ${i}`,
      source: "chrome" as const,
    }));
    // Warm up index once
    await executeNaturalLanguageSearch("工程化", bulk, DEFAULT_LLM_SETTINGS, fixedNow);
    // Second query hits cached MiniSearch index
    const t0 = performance.now();
    const fastRes = await executeNaturalLanguageSearch(
      "前端构建流水线",
      bulk,
      DEFAULT_LLM_SETTINGS,
      fixedNow
    );
    const elapsed = performance.now() - t0;
    expect(fastRes.results.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(120);
  });
});
