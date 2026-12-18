import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  HandCoins,
  Layers,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LEVEL_TO_SLUG, levelLabel } from "@/lib/period";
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
  const maxDailyCount = Math.max(
    1,
    ...data.dailyActivity.map((point) => Math.max(point.scheduled, point.completed)),
  );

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

      {/* ── 14-Day Activity + Horizon Breakdown ────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 14-Day Daily Activity Chart */}
        <Card className="border border-border/80 shadow-xs lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Activity className="h-4 w-4 text-primary" />
                14-Day Execution Trend
              </CardTitle>
              <CardDescription className="text-xs">
                Daily scheduled vs. completed tasks over the past two weeks
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-muted-foreground/30" />
                Scheduled
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
                Completed
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-end gap-1.5 pt-4">
              {data.dailyActivity.map((day) => {
                const scheduledHeight = Math.round((day.scheduled / maxDailyCount) * 100);
                const completedHeight = Math.round((day.completed / maxDailyCount) * 100);
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.dateKey}: ${day.completed} completed, ${day.scheduled} scheduled`}
                    className="group flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="flex w-full items-end justify-center gap-0.5 flex-1 min-h-0">
                      <div
                        className="w-2 rounded-t bg-muted-foreground/25 transition-all group-hover:bg-muted-foreground/45"
                        style={{ height: `${Math.max(day.scheduled > 0 ? 8 : 2, scheduledHeight)}%` }}
                      />
                      <div
                        className="w-2 rounded-t bg-primary transition-all group-hover:bg-primary/80"
                        style={{ height: `${Math.max(day.completed > 0 ? 8 : 2, completedHeight)}%` }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Horizon Progress */}
        <Card className="border border-border/80 shadow-xs lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Layers className="h-4 w-4 text-primary" />
                Completion by Horizon
              </CardTitle>
              <CardDescription className="text-xs">
                Progress across all 6 planning levels
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
              <Link href="/goals">
                Goals
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {data.horizonStats.map((stat) => (
              <div key={stat.level} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Link
                    href={`/planner/${LEVEL_TO_SLUG[stat.level]}`}
                    className="font-medium text-foreground hover:text-primary transition-colors"
                  >
                    {levelLabel(stat.level)}
                  </Link>
                  <span className="text-muted-foreground tabular-nums">
                    {stat.completed}/{stat.total} ({stat.rate}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${stat.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
