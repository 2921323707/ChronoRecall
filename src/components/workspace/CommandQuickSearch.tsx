import React from "react";
import { Clock, ExternalLink, Sparkles } from "lucide-react";
import type { HistoryRecord } from "@/types";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { PRESET_PROMPTS } from "@/components/workspace/ChronoSearchComposer";

interface CommandQuickSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: HistoryRecord[];
  onSelectPresetQuery: (query: string) => void;
}

export const CommandQuickSearch: React.FC<CommandQuickSearchProps> = ({
  open,
  onOpenChange,
  records,
  onSelectPresetQuery,
}) => {
  const recentTop = records.slice(0, 15);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="快速跳转历史网页或选择自然语言检索模板..." />
      <CommandList>
        <CommandEmpty>未找到匹配的条目，按 Enter 在主工作台执行深度 AI 语义检索</CommandEmpty>

        <CommandGroup heading="AI 自然语言检索模板">
          {PRESET_PROMPTS.map((p) => (
            <CommandItem
              key={p.label}
              value={`${p.label} ${p.query}`}
              onSelect={() => {
                onOpenChange(false);
                onSelectPresetQuery(p.query);
              }}
              className="text-xs gap-2 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{p.query}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="最近访问网页">
          {recentTop.map((rec) => (
            <CommandItem
              key={rec.id}
              value={`${rec.title} ${rec.domain} ${rec.url}`}
              onSelect={() => {
                onOpenChange(false);
                window.open(rec.url, "_blank", "noopener,noreferrer");
              }}
              className="flex items-center justify-between gap-2 text-xs cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{rec.title}</span>
              </div>
              <span className="font-mono text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                {rec.domain}
                <ExternalLink className="h-3 w-3" />
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};
