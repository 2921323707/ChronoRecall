import type { LLMSettings, ParsedSearchIntent } from "@/types";

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

const WEEKDAY_MAP: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 7,
  天: 7,
};

const CONCEPT_SYNONYM_CLUSTERS: Array<{ triggers: string[]; expansions: string[] }> = [
  {
    triggers: ["架构图", "流程图", "白板", "画图", "拓扑图", "手绘", "diagram", "whiteboard", "excalidraw", "mermaid"],
    expansions: ["架构图", "diagram", "diagrams", "whiteboard", "excalidraw", "d2", "mermaid", "sketching", "architecture", "flowchart"],
  },
  {
    triggers: ["慢查询", "慢sql", "数据库优化", "索引优化", "索引失效", "执行计划", "数据库", "sql优化", "mysql", "postgresql"],
    expansions: ["MySQL", "PostgreSQL", "B+ 树", "执行计划", "联合索引", "索引失效", "EXPLAIN", "ANALYZE", "SQL", "索引", "性能调优", "回表", "延迟"],
  },
  {
    triggers: ["组件库", "ui库", "前端组件", "shadcn", "21st", "react组件"],
    expansions: ["21st.dev", "shadcn", "component", "components", "registry", "React", "UI", "Tailwind"],
  },
  {
    triggers: ["输入框", "搜索框", "ai输入", "input"],
    expansions: ["input", "inputs", "AI chat inputs", "21st.dev", "search", "composer"],
  },
  {
    triggers: ["命令面板", "快捷键菜单", "command", "cmdk"],
    expansions: ["Command", "cmdk", "palette", "shortcut"],
  },
  {
    triggers: ["大模型", "本地模型", "向量", "语义搜索", "embedding", "ollama", "llm", "deepseek"],
    expansions: ["ollama", "Llama", "DeepSeek", "Qwen", "embedding", "Embeddings", "bge-m3", "local", "OpenAI"],
  },
  {
    triggers: ["rust", "异步", "协程", "tokio", "future"],
    expansions: ["Rust", "Tokio", "异步", "运行时", "Future", "async", "状态机"],
  },
  {
    triggers: ["工学椅", "椅子", "护腰", "久坐", "远程办公", "腰椎"],
    expansions: ["人体工学椅", "护腰", "远程办公", "居家", "久坐", "西昊", "保友", "赫曼米勒", "腰椎"],
  },
  {
    triggers: ["爬虫", "自动化", "网页测试", "抓取", "playwright", "scraping"],
    expansions: ["playwright", "Web Testing", "Automation", "scraping", "browser", "Chromium"],
  },
  {
    triggers: ["k8s", "容器网络", "云原生", "丢包", "ebpf", "cilium", "kubernetes"],
    expansions: ["Kubernetes", "Cilium", "eBPF", "容器网络", "Pod", "云原生", "排障", "丢包"],
  },
  {
    triggers: ["咖啡", "手冲", "磨豆", "瑰夏", "冲煮"],
    expansions: ["手冲咖啡", "研磨度", "水温", "四六冲煮法", "瑰夏", "萃取"],
  },
  {
    triggers: ["分布式", "一致性", "raft", "wal", "架构模式"],
    expansions: ["Distributed Systems", "Raft", "Wal", "Idempotent", "分布式", "一致性", "Martin Fowler"],
  },
  {
    triggers: ["扩展", "插件", "侧边栏", "浏览器历史", "indexeddb", "dexie"],
    expansions: ["chrome.history", "sidePanel", "Dexie", "IndexedDB", "Manifest V3", "Extensions"],
  },
];

const DOMAIN_HINTS: Array<{ patterns: RegExp; domains: string[]; terms: string[] }> = [
  { patterns: /(github|开源项目|开源库|仓库|repo)/i, domains: ["github.com"], terms: ["github"] },
  { patterns: /(b站|bilibili|哔哩哔哩|视频)/i, domains: ["bilibili.com"], terms: ["哔哩哔哩", "video"] },
  { patterns: /(知乎|问答|帖子)/i, domains: ["zhihu.com"], terms: ["知乎"] },
  { patterns: /(掘金)/i, domains: ["juejin.cn"], terms: ["掘金"] },
  { patterns: /(少数派)/i, domains: ["sspai.com"], terms: ["少数派"] },
];

const TIME_STOPWORDS = [
  "上周一", "上周二", "上周三", "上周四", "上周五", "上周六", "上周日", "上周天",
  "这周一", "这周二", "这周三", "这周四", "这周五", "这周六", "这周日", "这周天",
  "本周一", "本周二", "本周三", "本周四", "本周五", "本周六", "本周日", "本周天",
  "上个月底", "上月底", "上个月初", "上月初", "上个月", "上周", "这周", "本周",
  "大前天", "前天", "昨天", "今天", "刚刚", "前几天", "最近几天", "近一周", "近七天",
  "三个月前", "两个月前", "一个月前", "半夜", "深夜", "熬夜", "凌晨", "早上", "上午", "中午", "下午", "傍晚", "晚上",
  "看过的", "查过的", "搜过的", "收藏过的", "浏览过的", "打开过的", "找一下", "帮我找",
  "看过", "查过", "那个", "那篇", "那个讲", "关于", "有关", "文章", "博客", "网站", "网页", "工具", "教程", "的", "了",
];

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function parseIntentLocally(rawQuery: string, now: number = Date.now()): ParsedSearchIntent {
  const q = rawQuery.trim();
  const todayStart = startOfDay(now);

  let startTime: number | undefined;
  let endTime: number | undefined;
  let dateLabel: string | undefined;

  let hourRange: [number, number] | undefined;
  let hourLabel: string | undefined;

  // 1. Parse time-of-day window first (so single-day late-night ranges can include post-midnight!)
  if (/(半夜|深夜|熬夜)/.test(q)) {
    hourRange = [22, 4];
    hourLabel = "深夜 22:00 - 04:00";
  } else if (/凌晨/.test(q)) {
    hourRange = [0, 5];
    hourLabel = "凌晨 00:00 - 05:00";
  } else if (/(早上|上午|清晨)/.test(q)) {
    hourRange = [6, 11];
    hourLabel = "上午 06:00 - 11:59";
  } else if (/中午/.test(q)) {
    hourRange = [11, 14];
    hourLabel = "中午 11:00 - 14:00";
  } else if (/下午/.test(q)) {
    hourRange = [13, 18];
    hourLabel = "下午 13:00 - 18:00";
  } else if (/(晚上|傍晚|夜间)/.test(q)) {
    hourRange = [18, 23];
    hourLabel = "晚上 18:00 - 23:59";
  }

  // 2. Parse relative date range
  const lastWeekMatch = q.match(/上周([一二三四五六日天])/);
  const thisWeekMatch = q.match(/(?:这周|本周)([一二三四五六日天])/);
  const monthsAgoMatch = q.match(/([一二三四五六1-9])\s*个月前/);
  const daysAgoMatch = q.match(/(\d+|三|四|五|六|七|十)\s*天前/);

  const currentJsDay = new Date(now).getDay();
  const currentIso = currentJsDay === 0 ? 7 : currentJsDay;
  const thisMonday = todayStart - (currentIso - 1) * DAY_MS;

  if (lastWeekMatch) {
    const targetIso = WEEKDAY_MAP[lastWeekMatch[1]];
    const lastMonday = thisMonday - 7 * DAY_MS;
    startTime = lastMonday + (targetIso - 1) * DAY_MS;
    // Extend +5h if late-night wraps past midnight (e.g., Wed 23:42 -> Thu 00:15)
    const extraWrap = hourRange && hourRange[0] > hourRange[1] ? (hourRange[1] + 1) * HOUR_MS : 0;
    endTime = startTime + DAY_MS - 1 + extraWrap;
    dateLabel = `${formatShortDate(startTime)} (上周${lastWeekMatch[1]})`;
  } else if (thisWeekMatch) {
    const targetIso = WEEKDAY_MAP[thisWeekMatch[1]];
    startTime = thisMonday + (targetIso - 1) * DAY_MS;
    const extraWrap = hourRange && hourRange[0] > hourRange[1] ? (hourRange[1] + 1) * HOUR_MS : 0;
    endTime = startTime + DAY_MS - 1 + extraWrap;
    dateLabel = `${formatShortDate(startTime)} (本周${thisWeekMatch[1]})`;
  } else if (/(上个月底|上月底)/.test(q)) {
    const d = new Date(now);
    const prevMonthEnd = new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59, 999).getTime();
    const prevMonth20 = new Date(d.getFullYear(), d.getMonth() - 1, 20, 0, 0, 0, 0).getTime();
    startTime = prevMonth20;
    endTime = prevMonthEnd;
    dateLabel = `${formatShortDate(startTime)} - ${formatShortDate(endTime)} (上月底)`;
  } else if (/(上个月初|上月初)/.test(q)) {
    const d = new Date(now);
    startTime = new Date(d.getFullYear(), d.getMonth() - 1, 1, 0, 0, 0, 0).getTime();
    endTime = new Date(d.getFullYear(), d.getMonth() - 1, 10, 23, 59, 59, 999).getTime();
    dateLabel = `${formatShortDate(startTime)} - ${formatShortDate(endTime)} (上月初)`;
  } else if (/上个月/.test(q)) {
    const d = new Date(now);
    startTime = new Date(d.getFullYear(), d.getMonth() - 1, 1, 0, 0, 0, 0).getTime();
    endTime = new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59, 999).getTime();
    dateLabel = `${formatShortDate(startTime)} - ${formatShortDate(endTime)} (上个月)`;
  } else if (/上周/.test(q)) {
    startTime = thisMonday - 7 * DAY_MS;
    endTime = thisMonday - 1;
    dateLabel = `${formatShortDate(startTime)} - ${formatShortDate(endTime)} (上周)`;
  } else if (/今天/.test(q)) {
    startTime = todayStart;
    endTime = now;
    dateLabel = `${formatShortDate(startTime)} (今天)`;
  } else if (/昨天/.test(q)) {
    startTime = todayStart - DAY_MS;
    const extraWrap = hourRange && hourRange[0] > hourRange[1] ? (hourRange[1] + 1) * HOUR_MS : 0;
    endTime = todayStart - 1 + extraWrap;
    dateLabel = `${formatShortDate(startTime)} (昨天)`;
  } else if (/前天/.test(q) && !/大前天/.test(q)) {
    startTime = todayStart - 2 * DAY_MS;
    endTime = todayStart - DAY_MS - 1;
    dateLabel = `${formatShortDate(startTime)} (前天)`;
  } else if (/(前几天|最近几天|近一周|近七天|这几天)/.test(q)) {
    startTime = todayStart - 7 * DAY_MS;
    endTime = now;
    dateLabel = "近 7 天";
  } else if (monthsAgoMatch) {
    const cnMap: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
    const m = cnMap[monthsAgoMatch[1]] ?? (parseInt(monthsAgoMatch[1], 10) || 3);
    startTime = todayStart - (m * 35 + 25) * DAY_MS;
    endTime = todayStart - Math.max(1, m * 25 - 10) * DAY_MS;
    dateLabel = `约 ${m} 个月前`;
  } else if (daysAgoMatch) {
    const cnMap: Record<string, number> = { 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 十: 10 };
    const n = cnMap[daysAgoMatch[1]] ?? (parseInt(daysAgoMatch[1], 10) || 3);
    startTime = todayStart - (n + 1) * DAY_MS;
    endTime = todayStart - (n - 1) * DAY_MS + DAY_MS - 1;
    dateLabel = `约 ${n} 天前`;
  }

  // 3. Domain detection
  const domains = new Set<string>();
  const expanded = new Set<string>();

  for (const dh of DOMAIN_HINTS) {
    if (dh.patterns.test(q)) {
      dh.domains.forEach((d) => domains.add(d));
      dh.terms.forEach((t) => expanded.add(t));
    }
  }

  // 4. Clean core topic terms
  let cleaned = q;
  for (const sw of TIME_STOPWORDS) {
    cleaned = cleaned.split(sw).join(" ");
  }
  const coreTerms = cleaned
    .split(/[\s,，。？！?!、/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 1);

  coreTerms.forEach((t) => expanded.add(t));

  // Extract English words & meaningful 2-char Chinese sub-phrases from cleaned topic
  const engWords = cleaned.match(/[a-zA-Z0-9+#.-]{2,}/g) ?? [];
  engWords.forEach((w) => expanded.add(w));

  const cjkBlocks = cleaned.match(/[\u4e00-\u9fa5]{2,}/g) ?? [];
  for (const block of cjkBlocks) {
    expanded.add(block);
    if (block.length >= 4) {
      for (let i = 0; i <= block.length - 2; i++) {
        expanded.add(block.slice(i, i + 2));
      }
    }
  }

  // 5. Concept Synonym Expansion
  const lowerQ = q.toLowerCase();
  for (const cluster of CONCEPT_SYNONYM_CLUSTERS) {
    if (cluster.triggers.some((trig) => lowerQ.includes(trig.toLowerCase()))) {
      cluster.expansions.forEach((exp) => expanded.add(exp));
    }
  }

  return {
    rawQuery: q,
    startTime,
    endTime,
    dateLabel,
    hourRange,
    hourLabel,
    domains: domains.size > 0 ? Array.from(domains) : undefined,
    coreTerms: coreTerms.length > 0 ? coreTerms : [q],
    expandedTerms: Array.from(expanded).slice(0, 16),
    usedLLM: false,
    engineLabel: "本地混合语义引擎",
  };
}

export async function parseIntentWithLLM(
  rawQuery: string,
  settings: LLMSettings,
  now: number = Date.now()
): Promise<ParsedSearchIntent> {
  const localBase = parseIntentLocally(rawQuery, now);
  if (!settings.enabled) return localBase;
  if (settings.providerPreset !== "ollama" && !settings.apiKey.trim()) {
    return localBase;
  }

  try {
    const nowIso = new Date(now).toString();
    const endpoint = `${settings.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (settings.apiKey.trim()) {
      headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);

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
              "你是浏览器历史记录检索意图解析器。根据当前本地时间，将用户的自然语言查询拆解为严格 JSON：" +
              '{"startDateIso": string|null, "endDateIso": string|null, "dateLabel": string|null, "hourRange": [number,number]|null, "hourLabel": string|null, "domains": string[], "expandedTerms": string[]}。' +
              "expandedTerms 必须同时包含中文同义词与对应的英文技术词/知名产品名（6-12个词）。只输出 JSON。",
          },
          {
            role: "user",
            content: `当前时间: ${nowIso}\n用户查询: ${rawQuery}`,
          },
        ],
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) return localBase;
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return localBase;

    const parsed = JSON.parse(content);
    const mergedTerms = Array.from(
      new Set([
        ...(Array.isArray(parsed.expandedTerms) ? parsed.expandedTerms : []),
        ...localBase.expandedTerms,
      ])
    ).slice(0, 18);

    const startMs = parsed.startDateIso ? Date.parse(parsed.startDateIso) : NaN;
    const endMs = parsed.endDateIso ? Date.parse(parsed.endDateIso) : NaN;

    return {
      rawQuery,
      startTime: !Number.isNaN(startMs) ? startMs : localBase.startTime,
      endTime: !Number.isNaN(endMs) ? endMs : localBase.endTime,
      dateLabel: parsed.dateLabel || localBase.dateLabel,
      hourRange:
        Array.isArray(parsed.hourRange) && parsed.hourRange.length === 2
          ? [Number(parsed.hourRange[0]), Number(parsed.hourRange[1])]
          : localBase.hourRange,
      hourLabel: parsed.hourLabel || localBase.hourLabel,
      domains:
        Array.isArray(parsed.domains) && parsed.domains.length > 0
          ? parsed.domains
          : localBase.domains,
      coreTerms: localBase.coreTerms,
      expandedTerms: mergedTerms,
      usedLLM: true,
      engineLabel: `LLM 增强 (${settings.model})`,
    };
  } catch {
    return localBase;
  }
}
