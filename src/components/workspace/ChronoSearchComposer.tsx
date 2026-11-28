import React, { useEffect, useRef, useState } from "react";
import {
  CornerDownLeft,
  Loader2,
  Search,
  Sparkles,
  X,
  Command as CommandIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PresetPrompt {
  label: string;
  query: string;
}

export const PRESET_PROMPTS: PresetPrompt[] = [
  {
    label: "上周三半夜画架构图开源库",
    query: "上周三半夜看过的那个画架构图的开源项目",
  },
  {
    label: "上月底数据库慢查询文章",
    query: "上个月底查过的数据库慢查询索引优化文章",
  },
  {
    label: "前几天 React AI 组件库",
    query: "前几天收藏过的 React AI 输入框组件库网站",
  },
  {
    label: "B站 Rust 异步运行时视频",
    query: "昨天晚上在B站看过的 Rust 异步教程视频",
  },
  {
    label: "知乎远程办公人体工学椅",
    query: "前几天在知乎看过的远程办公护腰人体工学椅帖子",
  },
];

interface ChronoSearchComposerProps {
  committedQuery: string;
  onSubmit: (q: string) => void;
  onOpenCommandPalette: () => void;
  isSearching: boolean;
  compact?: boolean;
  aiMode: boolean;
  onToggleAiMode: (currentDraft: string) => void;
}

/**
 * Isolated internal typing state (`draft`) prevents re-rendering the parent result list on every keystroke.
 */
export const ChronoSearchComposer: React.FC<ChronoSearchComposerProps> = ({
  committedQuery,
  onSubmit,
  onOpenCommandPalette,
  isSearching,
  compact = false,
  aiMode,
  onToggleAiMode,
}) => {
  const [draft, setDraft] = useState<string>(committedQuery);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(committedQuery);
  }, [committedQuery]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [draft]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit(draft);
    }
  };

  return (
    <div className="space-y-2.5">
      <div
        className={cn(
          "group relative rounded-2xl border bg-card transition-colors duration-150 shadow-sm",
          "focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/15",
          compact ? "p-2.5" : "p-3.5"
        )}
      >
        <div className="flex items-start gap-2.5">
          <div className="mt-1 shrink-0">
            {isSearching ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : aiMode ? (
              <Sparkles className="h-4 w-4 text-primary" />
            ) : (
              <Search className="h-4 w-4 text-muted-foreground" />
            )}
          </div>

          <textarea
            ref={textareaRef}
            rows={1}
            data-testid="nl-search-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              aiMode
                ? "用自然语言描述印象，例如：上周三半夜看过的画架构图开源项目..."
                : "输入标题或网址关键词过滤..."
            }
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
          />

          {draft && (
            <button
              type="button"
              aria-label="清空输入"
              onClick={() => {
                setDraft("");
                onSubmit("");
              }}
              className="mt-0.5 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground transition"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="ai-mode-toggle"
              onClick={() => onToggleAiMode(draft)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                aiMode
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
              )}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="sm:hidden">{aiMode ? "AI 语义解析" : "关键词过滤"}</span>
              <span className="hidden sm:inline">
                {aiMode ? "AI 语义 + 时段解析已开启" : "字面关键词过滤"}
              </span>
            </button>

            {!compact && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                data-testid="open-cmdk-btn"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-1 font-mono text-xs text-muted-foreground hover:text-foreground transition"
              >
                <CommandIcon className="h-3 w-3" />
                <span>Ctrl+K 速查</span>
              </button>
            )}
          </div>

          <Button
            size="sm"
            data-testid="nl-search-submit"
            onClick={() => onSubmit(draft)}
            disabled={isSearching}
            className="h-7 rounded-lg px-3 text-xs font-medium gap-1.5"
          >
            <span>检索历史</span>
            <CornerDownLeft className="h-3 w-3 opacity-80" />
          </Button>
        </div>
      </div>

      {/* Preset Natural Language Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground shrink-0">试试搜：</span>
        {(compact ? PRESET_PROMPTS.slice(0, 3) : PRESET_PROMPTS).map((preset) => (
          <Badge
            key={preset.label}
            variant={draft === preset.query ? "default" : "secondary"}
            data-testid={`preset-chip-${preset.label}`}
            onClick={() => {
              setDraft(preset.query);
              onSubmit(preset.query);
            }}
            className="cursor-pointer font-normal text-xs px-2 py-0.5 hover:opacity-90 transition"
          >
            {preset.label}
          </Badge>
        ))}
      </div>
    </div>
  );
};
