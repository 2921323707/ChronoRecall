import type { HistoryRecord } from "@/types";

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

function getStartOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getLastWeekIsoDayTimestamp(now: number, targetIsoDay: number, hour: number, minute: number): number {
  const todayStart = getStartOfDay(now);
  const currentDay = new Date(now).getDay();
  const currentIso = currentDay === 0 ? 7 : currentDay;
  const thisMonday = todayStart - (currentIso - 1) * DAY_MS;
  const lastMonday = thisMonday - 7 * DAY_MS;
  const targetDayStart = lastMonday + (targetIsoDay - 1) * DAY_MS;
  return targetDayStart + hour * HOUR_MS + minute * 60 * 1000;
}

function getLastMonthEndTimestamp(now: number, daysBeforeEnd: number, hour: number, minute: number): number {
  const d = new Date(now);
  // Day 0 of current month = last day of previous month
  const lastDayPrevMonth = new Date(d.getFullYear(), d.getMonth(), 0, hour, minute, 0, 0);
  return lastDayPrevMonth.getTime() - daysBeforeEnd * DAY_MS;
}

export function extractUrlTokens(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const hostParts = u.hostname.replace(/^www\./, "").split(/[.-]/);
    const pathParts = decodeURIComponent(u.pathname + " " + u.search)
      .split(/[\/_\-?&=.+#]+/)
      .filter((seg) => seg.length > 1 && !/^\d+$/.test(seg));
    return Array.from(new Set([...hostParts, ...pathParts])).join(" ");
  } catch {
    return rawUrl;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

export function makeRecordId(url: string): string {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i++) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `hr_${(hash >>> 0).toString(36)}_${url.length}`;
}

export function createSeedRecords(now: number = Date.now()): HistoryRecord[] {
  const todayStart = getStartOfDay(now);
  const lastWed2342 = getLastWeekIsoDayTimestamp(now, 3, 23, 42);
  const lastThu0015 = lastWed2342 + 33 * 60 * 1000; // Same late-night session crossing midnight!
  const lastWed2310 = getLastWeekIsoDayTimestamp(now, 3, 23, 10);
  const lastFri2130 = getLastWeekIsoDayTimestamp(now, 5, 21, 30);

  const rawItems: Array<{
    url: string;
    title: string;
    lastVisitTime: number;
    visitCount: number;
    summary?: string;
    source?: HistoryRecord["source"];
  }> = [
    // Today & Yesterday
    {
      url: "https://21st.dev/community/components",
      title: "21st.dev – The NPM for Design Engineers · Open-Source shadcn/ui Component Registry",
      lastVisitTime: todayStart - 2 * DAY_MS + 20 * HOUR_MS + 12 * 60000,
      visitCount: 6,
      summary: "Discover and install modern React UI components, AI chat inputs, command menus, and Tailwind templates via npx shadcn add.",
    },
    {
      url: "https://ui.shadcn.com/docs/components/command",
      title: "Command (cmdk) - shadcn/ui Documentation",
      lastVisitTime: todayStart - 2 * DAY_MS + 20 * HOUR_MS + 35 * 60000,
      visitCount: 4,
      summary: "Fast, composable, unstyled command menu for React powered by pacocoursey/cmdk.",
    },
    {
      url: "https://developer.chrome.com/docs/extensions/reference/api/history",
      title: "chrome.history | API Reference | Chrome for Developers",
      lastVisitTime: now - 3 * HOUR_MS,
      visitCount: 5,
      summary: "Use the chrome.history API to interact with the browser's record of visited pages, search history items, and listen to visits.",
    },
    {
      url: "https://developer.chrome.com/docs/extensions/reference/api/sidePanel",
      title: "chrome.sidePanel | Chrome Extensions Manifest V3",
      lastVisitTime: now - 2 * HOUR_MS,
      visitCount: 3,
      summary: "Host content in the browser's side panel alongside the main content of a webpage.",
    },
    {
      url: "https://www.bilibili.com/video/BV1rustAsyncTokio",
      title: "【硬核图解】30分钟彻底搞懂 Rust Tokio 异步运行时与 Pin/Future 状态机 - 哔哩哔哩",
      lastVisitTime: todayStart - 1 * DAY_MS + 21 * HOUR_MS + 15 * 60000,
      visitCount: 2,
      summary: "深入剖析 Rust async/await 零成本抽象原理、工作窃取调度器以及异步生命周期常见报错排查。",
    },
    {
      url: "https://www.zhihu.com/question/598123401",
      title: "程序员长期居家远程办公，2000-4000 元价位有哪些真正护腰的人体工学椅值得买？ - 知乎",
      lastVisitTime: todayStart - 4 * DAY_MS + 13 * HOUR_MS + 20 * 60000,
      visitCount: 3,
      summary: "横评保友金豪、西昊、赫曼米勒二手与国产双背支撑工学椅，久坐腰椎间盘突出避坑指南。",
    },

    // Last Wednesday Late Night Session (22:00 - 04:00) -> Diagram / Architecture Open Source Tools
    {
      url: "https://github.com/excalidraw/excalidraw",
      title: "excalidraw/excalidraw: Virtual whiteboard for sketching hand-drawn like diagrams",
      lastVisitTime: lastWed2342,
      visitCount: 5,
      summary: "An open source virtual hand-drawn style whiteboard for collaborative system architecture diagrams, wireframes, and technical sketches.",
    },
    {
      url: "https://github.com/terrastruct/d2",
      title: "terrastruct/d2: D2 is a modern diagram scripting language that turns text to diagrams",
      lastVisitTime: lastThu0015,
      visitCount: 2,
      summary: "Declarative diagramming language for software engineering architecture topologies and flowcharts.",
    },
    {
      url: "https://mermaid.js.org/syntax/architecture.html",
      title: "Architecture Diagrams (Beta) | Mermaid.js Official Docs",
      lastVisitTime: lastWed2310,
      visitCount: 3,
      summary: "Render cloud service and microservice architecture diagrams using Markdown-inspired text definitions.",
    },

    // Last Friday Night -> Local LLM & Ollama
    {
      url: "https://github.com/ollama/ollama",
      title: "ollama/ollama: Get up and running with Llama 3.3, DeepSeek-R1, Qwen 2.5 locally",
      lastVisitTime: lastFri2130,
      visitCount: 7,
      summary: "Run local large language models and embedding models with an OpenAI-compatible REST API.",
    },
    {
      url: "https://huggingface.co/BAAI/bge-m3",
      title: "BAAI/bge-m3 · Multi-Lingual, Multi-Functionality, Multi-Granularity Text Embeddings",
      lastVisitTime: lastFri2130 + 25 * 60000,
      visitCount: 3,
      summary: "Supports dense retrieval, lexical matching, and multi-vector interaction across 100+ languages including Chinese and English.",
    },

    // Last Month End -> Database Slow Query / Index Optimization (Title deliberately omits literal '慢查询'!)
    {
      url: "https://tech.meituan.com/2024/mysql-bplus-tree-index-tuning.html",
      title: "从 B+ 树底层原理谈 MySQL 执行计划与联合索引失效排查 - 美团技术团队",
      lastVisitTime: getLastMonthEndTimestamp(now, 3, 15, 18),
      visitCount: 4,
      summary: "详解最左前缀原则、回表代价、索引下推 ICP 以及高并发线上 SQL 延迟飙升的性能诊断闭环。",
    },
    {
      url: "https://juejin.cn/post/73918201948271",
      title: "PostgreSQL EXPLAIN ANALYZE 实战读懂指南与缓冲区命中分析 - 掘金",
      lastVisitTime: getLastMonthEndTimestamp(now, 2, 11, 4),
      visitCount: 2,
      summary: "手把手教你拆解 Seq Scan、Bitmap Heap Scan 与嵌套循环连接耗时瓶颈。",
    },
    {
      url: "https://use-the-index-luke.com/zh",
      title: "SQL 索引性能调优指南（中文版） - Use The Index, Luke!",
      lastVisitTime: getLastMonthEndTimestamp(now, 1, 23, 5),
      visitCount: 3,
      summary: "面向开发者的数据库索引设计与 WHERE / ORDER BY 性能优化百科。",
    },

    // Other rich realistic engineering & life records
    {
      url: "https://github.com/microsoft/playwright",
      title: "microsoft/playwright: Framework for Web Testing and Automation",
      lastVisitTime: todayStart - 9 * DAY_MS + 16 * HOUR_MS + 10 * 60000,
      visitCount: 4,
      summary: "Cross-browser end-to-end testing and headless scraping automation library for Chromium, Firefox and WebKit.",
    },
    {
      url: "https://dexie.org/docs/Tutorial/React",
      title: "Using Dexie.js in React with useLiveQuery - Offline IndexedDB Wrapper",
      lastVisitTime: todayStart - 6 * DAY_MS + 10 * HOUR_MS + 45 * 60000,
      visitCount: 3,
      summary: "Minimalistic wrapper for IndexedDB with reactive queries and fast bulkPut indexing.",
    },
    {
      url: "https://arthurchiao.art/blog/cilium-ebpf-k8s-networking-zh/",
      title: "深入理解 Cilium 与 eBPF：下一代 Kubernetes 容器网络数据面排障实录",
      lastVisitTime: todayStart - 42 * DAY_MS + 19 * HOUR_MS + 30 * 60000,
      visitCount: 2,
      summary: "跳过 iptables 链式规则开销，利用 eBPF Socket Map 加速云原生 Pod 间通信与丢包定位。",
    },
    {
      url: "https://sspai.com/post/89124",
      title: "手冲咖啡入门参数表：水温、研磨度与四六冲煮法风味调整笔记 - 少数派",
      lastVisitTime: todayStart - 12 * DAY_MS + 9 * HOUR_MS + 20 * 60000,
      visitCount: 2,
      summary: "埃塞俄比亚水洗豆与巴拿马瑰夏萃取率控制、酸甜平衡与手摇磨豆机刻度参考。",
    },
    // Beyond 90-day Takeout Archive demo item
    {
      url: "https://martinfowler.com/articles/patterns-of-distributed-systems/",
      title: "Patterns of Distributed Systems — Raft Lease, Wal, and Idempotent Receiver (Martin Fowler)",
      lastVisitTime: todayStart - 115 * DAY_MS + 14 * HOUR_MS + 10 * 60000,
      visitCount: 5,
      summary: "Google Takeout 归档记录（超过 90 天本地窗口）：分布式一致性、预写日志与分区容错核心架构模式。",
      source: "takeout",
    },
  ];

  return rawItems.map((item) => ({
    id: makeRecordId(item.url),
    url: item.url,
    title: item.title,
    domain: extractDomain(item.url),
    lastVisitTime: item.lastVisitTime,
    visitCount: item.visitCount,
    summary: item.summary,
    urlTokens: extractUrlTokens(item.url),
    source: item.source ?? "demo",
  }));
}
