import React, { useRef, useState } from "react";
import {
  CalendarRange,
  CheckCircle2,
  Database,
  Palette,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  ACCENT_THEME_OPTIONS,
  HISTORY_RANGE_OPTIONS,
  PROVIDER_PRESETS,
  type AccentThemeId,
  type HistoryRangeDays,
  type LLMSettings,
  type ProviderPresetId,
} from "@/types";
import {
  importTakeoutJson,
  injectDemoRecords,
  syncChromeNativeHistory,
} from "@/db/historyDb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface SettingsAndImportSheetProps {
  settings: LLMSettings;
  onSaveSettings: (next: LLMSettings) => Promise<void>;
  onLiveAccentChange: (accent: AccentThemeId) => void;
  onDataChanged: () => Promise<void>;
  activeWindowCount: number;
  totalDbCount: number;
  compactTrigger?: boolean;
}

export const SettingsAndImportSheet: React.FC<SettingsAndImportSheetProps> = ({
  settings,
  onSaveSettings,
  onLiveAccentChange,
  onDataChanged,
  activeWindowCount,
  totalDbCount,
  compactTrigger = false,
}) => {
  const [draft, setDraft] = useState<LLMSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const supportsPageCapture =
    typeof chrome === "undefined" ||
    !chrome.runtime?.getManifest ||
    Boolean(chrome.runtime.getManifest().content_scripts?.length);

  const handlePresetChange = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS[presetId];
    setDraft({
      ...draft,
      providerPreset: presetId,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
    });
  };

  const handleAccentClick = (accentId: AccentThemeId) => {
    const next = { ...draft, accentTheme: accentId };
    setDraft(next);
    onLiveAccentChange(accentId);
  };

  const handleApply = async () => {
    setBusy(true);
    try {
      await onSaveSettings(draft);
      setStatusMsg("配置已保存并立即生效");
      setTimeout(() => setStatusMsg(""), 2500);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const content = await file.text();
      const count = await importTakeoutJson(content);
      await onDataChanged();
      setStatusMsg(`成功导入 ${count} 条 Google Takeout 历史归档`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "JSON 解析失败");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleSyncNative = async () => {
    setBusy(true);
    try {
      const count = await syncChromeNativeHistory(draft.historyRangeDays, true);
      await onDataChanged();
      setStatusMsg(
        count > 0
          ? `已按所选时间范围同步 ${count} 条 Chrome 历史记录`
          : "已完成增量同步校验，当前无新增记录"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInjectDemo = async () => {
    setBusy(true);
    try {
      const count = await injectDemoRecords();
      await onDataChanged();
      setStatusMsg(`已注入 ${count} 条跨时段演示样本`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      onOpenChange={(open) => {
        if (open) {
          setDraft(settings);
          setStatusMsg("");
        }
      }}
    >
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          data-testid="open-settings-btn"
          title="检索范围、外观与模型配置"
          className={cn(
            "h-8 text-xs shrink-0",
            compactTrigger ? "w-8 px-0" : "w-8 px-0 sm:w-auto sm:px-2.5 sm:gap-1.5"
          )}
        >
          <Settings2 className="h-3.5 w-3.5 shrink-0" />
          {!compactTrigger && <span className="hidden sm:inline">配置</span>}
        </Button>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md overflow-y-auto space-y-5">
        <SheetHeader>
          <SheetTitle className="text-base">外观主题、检索范围与大模型配置</SheetTitle>
          <SheetDescription className="text-xs">
            默认加载最近 7 天以获得毫秒级秒开体验；输入“上个月底”等更早时间词时会自动按需检索对应历史切片。
          </SheetDescription>
        </SheetHeader>

        {/* Section A: Visual Accent Palette Picker */}
        <div className="space-y-2">
          <Label className="text-xs font-medium flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-primary" />
            界面强调色风格
          </Label>
          <div className="grid grid-cols-2 gap-2">
            {ACCENT_THEME_OPTIONS.map((opt) => {
              const active = draft.accentTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAccentClick(opt.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors text-left",
                    active
                      ? "border-primary bg-accent text-accent-foreground font-medium"
                      : "border-border bg-card text-foreground hover:bg-secondary/60"
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: opt.swatchHex }}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Separator />

        {/* Section B: History Time Window Scope */}
        <div className="space-y-2 rounded-lg border border-border bg-secondary/35 p-3">
          <Label className="text-xs font-medium flex items-center gap-1.5">
            <CalendarRange className="h-3.5 w-3.5 text-primary" />
            默认加载与活跃检索时间范围
          </Label>
          <Select
            value={String(draft.historyRangeDays)}
            onValueChange={(v) =>
              setDraft({ ...draft, historyRangeDays: Number(v) as HistoryRangeDays })
            }
          >
            <SelectTrigger data-testid="range-days-select" className="h-9 text-xs bg-card">
              <SelectValue placeholder="选择时间范围" />
            </SelectTrigger>
            <SelectContent>
              {HISTORY_RANGE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={String(opt.value)} className="text-xs">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            当前活跃窗口 <span className="font-mono font-medium text-foreground">{activeWindowCount}</span> 条（本地总库共缓存 <span className="font-mono">{totalDbCount}</span> 条）
          </p>
        </div>

        <Separator />

        {/* Section C: LLM Provider */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 p-3">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">启用大模型增强意图解析与精排</Label>
              <p className="text-xs text-muted-foreground">
                开启后调用大模型执行长尾自然语言拆解与 Top 结果重排
              </p>
            </div>
            <Switch
              data-testid="llm-enable-switch"
              checked={draft.enabled}
              onCheckedChange={(checked) => setDraft({ ...draft, enabled: checked })}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">模型服务商预设</Label>
            <Select
              value={draft.providerPreset}
              onValueChange={(v) => handlePresetChange(v as ProviderPresetId)}
            >
              <SelectTrigger data-testid="provider-select" className="h-9 text-xs">
                <SelectValue placeholder="选择服务商" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PROVIDER_PRESETS).map(([id, cfg]) => (
                  <SelectItem key={id} value={id} className="text-xs">
                    {cfg.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">API Base URL</Label>
            <Input
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              className="h-8 font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <Label className="text-xs">模型名称 (Model)</Label>
              <Input
                value={draft.model}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">API Key</Label>
              <Input
                type="password"
                value={draft.apiKey}
                placeholder={PROVIDER_PRESETS[draft.providerPreset].placeholderKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Section D: Privacy & Incremental Capture (Full Edition only) / Save Button */}
        <div className="space-y-3">
          {supportsPageCapture && (
            <>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-xs font-medium flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    新浏览网页自动提取正文摘要
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    使用 Readability 本地提取摘要存入 IndexedDB，绝不上传第三方云端
                  </p>
                </div>
                <Switch
                  checked={draft.enableIncrementalCapture}
                  onCheckedChange={(c) =>
                    setDraft({ ...draft, enableIncrementalCapture: c })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">隐私过滤域名黑名单（逗号分隔）</Label>
                <Input
                  value={draft.privacyBlacklist.join(", ")}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      privacyBlacklist: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="h-8 font-mono text-xs"
                />
              </div>
            </>
          )}

          <Button
            size="sm"
            disabled={busy}
            data-testid="save-settings-btn"
            onClick={handleApply}
            className="w-full text-xs"
          >
            保存配置并应用
          </Button>
        </div>

        <Separator />

        {/* Section E: Data Sync & Google Takeout >90d Import */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-primary" />
              数据同步与归档导入
            </span>
            <span className="font-mono text-muted-foreground">总库 {totalDbCount} 条</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={handleSyncNative}
              className="text-xs gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重刷当前范围历史
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              data-testid="reload-demo-btn"
              onClick={handleInjectDemo}
              className="text-xs gap-1.5"
            >
              补充演示样本
            </Button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            data-testid="takeout-file-input"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            data-testid="import-takeout-btn"
            onClick={() => fileInputRef.current?.click()}
            className="w-full text-xs gap-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            导入 Google Takeout History.json
          </Button>
        </div>

        {statusMsg && (
          <div
            data-testid="settings-status-msg"
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{statusMsg}</span>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
