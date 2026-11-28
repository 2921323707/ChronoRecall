import React, { useState } from "react";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Sparkles,
} from "lucide-react";
import type { RankedHistoryResult } from "@/types";
import { getFaviconUrl } from "@/db/historyDb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HistoryResultCardProps {
  item: RankedHistoryResult;
  showAiReason?: boolean;
  compact?: boolean;
}

function formatVisitTimestamp(ts: number): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const nowYear = new Date().getFullYear();
  return yyyy === nowYear ? `${mm}-${dd} ${hh}:${min}` : `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

const SOURCE_LABELS: Record<string, string> = {
  chrome: "Chrome 本地",
  content: "已索引正文摘要",
  takeout: "Takeout 归档",
  demo: "存量演示样本",
};

export const HistoryResultCard: React.FC<HistoryResultCardProps> = React.memo(
  ({ item, showAiReason = true, compact = false }) => {
    const [copied, setCopied] = useState(false);
    const [faviconErr, setFaviconErr] = useState(false);
    const { record, score, matchReason, matchedBadges } = item;
    const faviconSrc = getFaviconUrl(record.url);

    const handleCopy = async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(record.url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } catch {
        // Ignore clipboard failures
      }
    };

    return (
      <div
        data-testid="history-result-card"
        className={cn(
          "group rounded-xl border border-border bg-card transition-colors duration-150 hover:border-primary/50",
          compact ? "p-2.5 space-y-2" : "p-3.5 space-y-2.5"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/60 text-xs font-semibold uppercase text-muted-foreground">
              {faviconSrc && !faviconErr ? (
                <img
                  src={faviconSrc}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-4 w-4 rounded-sm"
                  onError={() => setFaviconErr(true)}
                />
              ) : (
                record.domain.slice(0, 2) || <Globe className="h-3.5 w-3.5" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <a
                href={record.url}
                target="_blank"
                rel="noreferrer"
                className="block font-medium text-sm text-foreground hover:text-primary transition line-clamp-2 leading-snug"
              >
                {record.title}
              </a>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-muted-foreground">
                <span className="truncate max-w-[220px]">{record.domain}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatVisitTimestamp(record.lastVisitTime)}
                </span>
                <span>·</span>
                <span>访问 {record.visitCount} 次</span>
                <Badge variant="outline" className="font-sans text-xs py-0 px-1.5 h-5">
                  {SOURCE_LABELS[record.source] ?? record.source}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {showAiReason && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-mono text-xs font-medium",
                  score >= 88
                    ? "bg-success/15 text-success"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                {score}% 匹配
              </span>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              title="复制网址"
              onClick={handleCopy}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              asChild
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              title="新标签页打开"
            >
              <a href={record.url} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>

        {!compact && record.summary && (
          <p className="text-xs text-muted-foreground line-clamp-2 pl-9 leading-relaxed">
            <FileText className="inline h-3 w-3 mr-1 -mt-0.5 opacity-70" />
            {record.summary}
          </p>
        )}

        {showAiReason && matchReason && (
          <div
            data-testid="ai-match-reason"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-accent/65 px-2.5 py-1.5 text-xs"
          >
            <div className="flex items-start gap-1.5 min-w-0 text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
              <span className="line-clamp-2">
                <strong className="font-medium">命中依据：</strong>
                {matchReason}
              </span>
            </div>
            {matchedBadges.length > 0 && (
              <div className="flex items-center gap-1 shrink-0">
                {matchedBadges.map((b) => (
                  <span
                    key={b}
                    className="rounded bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground border border-border/60"
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);
HistoryResultCard.displayName = "HistoryResultCard";
