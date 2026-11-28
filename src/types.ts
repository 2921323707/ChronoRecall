export type HistorySource = "chrome" | "takeout" | "content" | "demo";

export interface HistoryRecord {
  id: string;
  url: string;
  title: string;
  domain: string;
  lastVisitTime: number;
  visitCount: number;
  typedCount?: number;
  summary?: string;
  urlTokens?: string;
  source: HistorySource;
}

export interface ParsedSearchIntent {
  rawQuery: string;
  startTime?: number;
  endTime?: number;
  dateLabel?: string;
  hourRange?: [number, number];
  hourLabel?: string;
  domains?: string[];
  expandedTerms: string[];
  coreTerms: string[];
  usedLLM: boolean;
  engineLabel: string;
}

export interface RankedHistoryResult {
  record: HistoryRecord;
  score: number;
  matchReason: string;
  matchedBadges: string[];
}

export interface SearchResponse {
  intent: ParsedSearchIntent;
  results: RankedHistoryResult[];
  totalIndexed: number;
  candidateCount: number;
  elapsedMs: number;
  autoExpandedHistoryRange?: boolean;
}

export type ProviderPresetId =
  | "deepseek"
  | "openai"
  | "gemini"
  | "qwen"
  | "ollama"
  | "custom";

export type HistoryRangeDays = 7 | 14 | 30 | 90 | 0;

export const HISTORY_RANGE_OPTIONS: Array<{
  value: HistoryRangeDays;
  shortLabel: string;
  label: string;
}> = [
  { value: 7, shortLabel: "近 7 天", label: "最近 7 天 (推荐极速)" },
  { value: 14, shortLabel: "近 14 天", label: "最近 14 天" },
  { value: 30, shortLabel: "近 30 天", label: "最近 30 天" },
  { value: 90, shortLabel: "近 90 天", label: "最近 90 天" },
  { value: 0, shortLabel: "全部记录", label: "全部归档记录" },
];

export type AccentThemeId = "ocean" | "zinc" | "teal" | "amber";

export const ACCENT_THEME_OPTIONS: Array<{
  id: AccentThemeId;
  label: string;
  swatchHex: string;
}> = [
  { id: "ocean", label: "克制蓝 (默认)", swatchHex: "#136DEC" },
  { id: "zinc", label: "极简石墨黑", swatchHex: "#18181B" },
  { id: "teal", label: "松石翡翠青", swatchHex: "#0D9488" },
  { id: "amber", label: "暖调琥珀橙", swatchHex: "#D97706" },
];

export interface LLMSettings {
  enabled: boolean;
  providerPreset: ProviderPresetId;
  baseUrl: string;
  apiKey: string;
  model: string;
  historyRangeDays: HistoryRangeDays;
  accentTheme: AccentThemeId;
  enableIncrementalCapture: boolean;
  privacyBlacklist: string[];
}

export const PROVIDER_PRESETS: Record<
  ProviderPresetId,
  { label: string; baseUrl: string; defaultModel: string; placeholderKey: string }
> = {
  deepseek: {
    label: "DeepSeek (推荐中文性价比)",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    placeholderKey: "sk-...",
  },
  gemini: {
    label: "Google Gemini (OpenAI 兼容端点)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    placeholderKey: "AIza...",
  },
  qwen: {
    label: "通义千问 DashScope",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen-plus",
    placeholderKey: "sk-...",
  },
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    placeholderKey: "sk-...",
  },
  ollama: {
    label: "本地 Ollama (免 Key 离线隐私)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen2.5:7b",
    placeholderKey: "ollama (本地无需填写)",
  },
  custom: {
    label: "自定义 OpenAI 兼容接口",
    baseUrl: "https://api.example.com/v1",
    defaultModel: "gpt-4o-mini",
    placeholderKey: "sk-...",
  },
};

export const DEFAULT_LLM_SETTINGS: LLMSettings = {
  enabled: false,
  providerPreset: "deepseek",
  baseUrl: PROVIDER_PRESETS.deepseek.baseUrl,
  apiKey: "",
  model: PROVIDER_PRESETS.deepseek.defaultModel,
  historyRangeDays: 7,
  accentTheme: "ocean",
  enableIncrementalCapture: true,
  privacyBlacklist: [
    "localhost",
    "127.0.0.1",
    "mail.google.com",
    "outlook.live.com",
    "alipay.com",
    "bank",
  ],
};
