import React, { useEffect, useMemo, useState } from "react";
import { Calendar, ChevronDown, ExternalLink, Filter, Trash2 } from "lucide-react";
import type { HistoryRecord } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DateTimelineViewProps {
  records: HistoryRecord[];
  onDeleteRecord: (id: string) => void;
  compact?: boolean;
}

const WEEKDAY_CN = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const PAGE_SIZE = 120;

function formatDayGroupHeader(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(ts);
  target.setHours(0, 0, 0, 0);

  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
  const datePart = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAY_CN[d.getDay()]}`;

  if (diffDays === 0) return `今天 — ${datePart}`;
  if (diffDays === 1) return `昨天 — ${datePart}`;
  return datePart;
}

function formatHourMinute(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export const DateTimelineView: React.FC<DateTimelineViewProps> = ({
  records,
  onDeleteRecord,
  compact = false,
}) => {
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [quickFilter, setQuickFilter] = useState<string>("");
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [domainFilter, quickFilter, records.length]);

  const topDomains = useMemo(() => {
    const counts = new Map<string, number>();
    const sample = records.length > 5000 ? records.slice(0, 5000) : records;
    for (const r of sample) {
      counts.set(r.domain, (counts.get(r.domain) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [records]);

  const { groupedByDay, totalFiltered } = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    const filtered = records.filter((r) => {
      if (domainFilter !== "all" && r.domain !== domainFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.url.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const visibleSlice = filtered.slice(0, visibleLimit);
    const groups: Array<{ dayKey: string; label: string; items: HistoryRecord[] }> = [];
    const map = new Map<string, { dayKey: string; label: string; items: HistoryRecord[] }>();

    for (const item of visibleSlice) {
      const d = new Date(item.lastVisitTime);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      let grp = map.get(key);
      if (!grp) {
        grp = {
          dayKey: key,
          label: formatDayGroupHeader(item.lastVisitTime),
          items: [],
        };
        map.set(key, grp);
        groups.push(grp);
      }
      grp.items.push(item);
    }
    return { groupedByDay: groups, totalFiltered: filtered.length };
  }, [records, domainFilter, quickFilter, visibleLimit]);

  const remaining = Math.max(0, totalFiltered - visibleLimit);

  return (
    <div data-testid="date-timeline-view" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-muted-foreground mr-1" />
          <Badge
            variant={domainFilter === "all" ? "default" : "secondary"}
            onClick={() => setDomainFilter("all")}
            className="cursor-pointer text-xs"
          >
            全部站点 ({records.length})
          </Badge>
          {topDomains.map(([dom, cnt]) => (
            <Badge
              key={dom}
              variant={domainFilter === dom ? "default" : "secondary"}
              onClick={() => setDomainFilter(dom)}
              className="cursor-pointer font-mono text-xs"
            >
              {dom} ({cnt})
            </Badge>
          ))}
        </div>

        {!compact && (
          <Input
            value={quickFilter}
            onChange={(e) => setQuickFilter(e.target.value)}
            placeholder="在此日期流内快速筛选标题/域名..."
            className="h-8 w-64 text-xs"
          />
        )}
      </div>

      {groupedByDay.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          当前时间窗口与筛选条件下暂无浏览记录
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDay.map((group) => (
            <section key={group.dayKey} className="space-y-2">
              <div className="sticky top-0 z-10 flex items-center gap-2 bg-background/95 py-1.5 backdrop-blur">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                <h3 className="text-xs font-semibold text-foreground">{group.label}</h3>
                <span className="font-mono text-xs text-muted-foreground">
                  ({group.items.length} 条)
                </span>
              </div>

              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center justify-between gap-3 px-3.5 py-2 text-sm hover:bg-secondary/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-muted-foreground shrink-0 w-12">
                        {formatHourMinute(item.lastVisitTime)}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate font-medium text-foreground hover:text-primary transition-colors"
                      >
                        {item.title}
                      </a>
                      <span className="hidden sm:inline font-mono text-xs text-muted-foreground truncate max-w-[180px]">
                        {item.domain}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 opacity-75 group-hover:opacity-100">
                      <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                        <a href={item.url} target="_blank" rel="noreferrer" title="打开网页">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        title="从本地索引移除"
                        onClick={() => onDeleteRecord(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {remaining > 0 && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                className="text-xs gap-1.5"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                加载更多历史记录（当前已展示 {visibleLimit} 条，剩余 {remaining} 条）
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
