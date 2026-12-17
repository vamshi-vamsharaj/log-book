import {
  CheckCircle2,
  Clock,
  Flame,
  HandCoins,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/features/expenses/types";
import type { AnalyticsSummary } from "@/features/analytics/services/analytics.service";

function formatTrackedDuration(seconds: number): string {
  if (seconds <= 0) return "0m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${Math.max(1, minutes)}m`;
}

export function AnalyticsDashboard({ data }: { data: AnalyticsSummary }) {
  const recoveryRate =
    data.expenseStats.totalLent > 0
      ? Math.round((data.expenseStats.totalRecovered / data.expenseStats.totalLent) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* ── KPI Summary Grid ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Completion Rate
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight">{data.completionRate}%</span>
              <span className="text-xs text-muted-foreground">
                {data.completedTasks} / {data.totalTasks} tasks
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${data.completionRate}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Today: {data.todayCompleted}/{data.todayTotal} scheduled completed
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Focus & Estimates
            </CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight">
                {formatTrackedDuration(data.totalTrackedSeconds)}
              </span>
              <span className="text-xs text-muted-foreground">tracked</span>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {Math.round(data.totalEstimatedMinutes / 60)}h {data.totalEstimatedMinutes % 60}m
                planned
              </Badge>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Active timer sessions recorded across tasks
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Backlog & Carry-Over
            </CardTitle>
            <Flame className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight">{data.carriedForwardCount}</span>
              <span className="text-xs text-muted-foreground">carried forward</span>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <Badge
                variant="outline"
                className={
                  data.carriedForwardCount === 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-400"
                }
              >
                {data.activeTasks} active · {data.skippedTasks} skipped
              </Badge>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Overdue tasks stay visible until completed or skipped
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Lending Recovery
            </CardTitle>
            <HandCoins className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight">{recoveryRate}%</span>
              <span className="text-xs text-muted-foreground">repaid</span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${recoveryRate}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Due: {formatCurrency(data.expenseStats.totalOutstanding)} of{" "}
              {formatCurrency(data.expenseStats.totalLent)}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
