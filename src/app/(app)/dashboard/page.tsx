import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  HandCoins,
  Inbox,
  Target,
} from "lucide-react";

import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { localDateKey, periodKeyFor } from "@/lib/period";
import * as expenseService from "@/features/expenses/services/expense.service";
import { formatCurrency } from "@/features/expenses/types";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const today = localDateKey();
  const weekKey = periodKeyFor("WEEK", today);
  const monthKey = periodKeyFor("MONTH", today);

  // 1. Fetch Today's Day Planner Tasks
  const todayTasks = await db.task.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      level: "DAY",
      periodKey: today,
    },
    include: {
      subtasks: { orderBy: { order: "asc" } },
    },
    orderBy: [{ completed: "asc" }, { order: "asc" }, { createdAt: "desc" }],
  });

  // 2. Fetch Carry-Forward Tasks (Scheduled on a past date, still uncompleted)
  const carryForwardTasks = await db.task.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      completed: false,
      skippedAt: null,
      level: "DAY",
      scheduledDate: {
        lt: today,
        not: null,
      },
    },
    orderBy: { scheduledDate: "desc" },
  });

  // 3. Fetch Unscheduled Tasks in Holding Area (Backlog)
  const unscheduledTasks = await db.task.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      completed: false,
      scheduledDate: null,
    },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    take: 6,
  });
  const unscheduledTotalCount = await db.task.count({
    where: {
      userId: user.id,
      deletedAt: null,
      completed: false,
      scheduledDate: null,
    },
  });

  // 4. Fetch Multi-Horizon Goals (Week & Month)
  const [weekTasks, monthTasks] = await Promise.all([
    db.task.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        level: "WEEK",
        periodKey: weekKey,
      },
      take: 4,
    }),
    db.task.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        level: "MONTH",
        periodKey: monthKey,
      },
      take: 3,
    }),
  ]);

  // 5. Fetch Expense Tracker stats & recent borrowers
  const [expenseStats, allBorrowerExpenses] = await Promise.all([
    expenseService.getExpenseStats(user.id),
    expenseService.listExpenses(user.id),
  ]);
  const borrowerExpenses = allBorrowerExpenses.slice(0, 5);

  // Derived metrics
  const completedTodayCount = todayTasks.filter((t) => t.completed).length;
  const totalTodayCount = todayTasks.length;
  const todayProgressPercent =
    totalTodayCount > 0 ? Math.round((completedTodayCount / totalTodayCount) * 100) : 0;

  const formattedDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <PageContainer
      title={`Welcome back, ${user.name || "there"}`}
      description={formattedDate}
    >
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Here is your productivity snapshot across all horizons and finances.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="default" className="shadow-xs">
            <Link href="/planner/day">
              <Calendar className="mr-1.5 h-3.5 w-3.5" />
              Day Planner
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/calendar">Calendar</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/expenses">
              <HandCoins className="mr-1.5 h-3.5 w-3.5 text-primary" />
              Expenses
            </Link>
          </Button>
        </div>
      </div>
      <div className="space-y-6">
        {/* ── Top Metric Cards Grid ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Today's Progress */}
          <Card className="relative overflow-hidden border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Today&apos;s Focus
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {completedTodayCount}/{totalTodayCount}
                </span>
                <span className="text-xs text-muted-foreground">tasks completed</span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${todayProgressPercent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {totalTodayCount === 0
                  ? "No tasks scheduled for today yet."
                  : `${todayProgressPercent}% completed · ${totalTodayCount - completedTodayCount} remaining`}
              </p>
            </CardContent>
          </Card>

          {/* 2. Carried Forward Tasks */}
          <Card className="relative overflow-hidden border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Carry-Forward
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {carryForwardTasks.length}
                </span>
                <span className="text-xs text-muted-foreground">from past days</span>
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                {carryForwardTasks.length > 0 ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-400"
                  >
                    Needs attention
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
                  >
                    All caught up
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {carryForwardTasks.length > 0
                  ? "Unfinished work carried forward through today."
                  : "No overdue tasks carried forward."}
              </p>
            </CardContent>
          </Card>

          {/* 3. Unscheduled Inbox */}
          <Card className="relative overflow-hidden border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Holding Area Inbox
              </CardTitle>
              <Inbox className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {unscheduledTotalCount}
                </span>
                <span className="text-xs text-muted-foreground">unscheduled tasks</span>
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  Holding area
                </Badge>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Drag onto calendar or today&apos;s plan when ready.
              </p>
            </CardContent>
          </Card>

          {/* 4. Money to Collect */}
          <Card className="relative overflow-hidden border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Money to Collect
              </CardTitle>
              <HandCoins className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {formatCurrency(expenseStats.totalOutstanding)}
                </span>
                <span className="text-xs text-muted-foreground">due</span>
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                <Badge
                  variant="outline"
                  className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
                >
                  {expenseStats.activeDebtorsCount} borrower{expenseStats.activeDebtorsCount === 1 ? "" : "s"}
                </Badge>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Total lent: {formatCurrency(expenseStats.totalLent)} · Recovered:{" "}
                {formatCurrency(expenseStats.totalRecovered)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* ── Main Two-Column Grid ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Tasks & Carry-Forward (7 cols) */}
          <div className="space-y-6 lg:col-span-7">
            {/* Today's Agenda Card */}
            <Card className="border border-border/80 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Today&apos;s Agenda</CardTitle>
                  <CardDescription className="text-xs">
                    {todayTasks.length} task{todayTasks.length === 1 ? "" : "s"} scheduled for today
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
                  <Link href="/planner/day">
                    Open Planner
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {todayTasks.length > 0 ? (
                  todayTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-card/60 p-3 text-xs transition-colors hover:bg-accent/40"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            task.completed
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40"
                          }`}
                        >
                          {task.completed && <CheckCircle2 className="h-3 w-3" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-medium leading-snug truncate ${
                              task.completed
                                ? "text-muted-foreground/70 line-through"
                                : "text-foreground"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            {task.scheduledTime ? (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="h-2.5 w-2.5" />
                                {task.scheduledTime}
                              </span>
                            ) : null}
                            {task.estimatedMinutes ? (
                              <span>{task.estimatedMinutes}m</span>
                            ) : null}
                            {task.subtasks.length > 0 ? (
                              <span>
                                {task.subtasks.filter((s) => s.completed).length}/
                                {task.subtasks.length} subtasks
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={task.completed ? "secondary" : "outline"}
                        className="text-[10px] shrink-0"
                      >
                        {task.completed ? "Completed" : "In Progress"}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-muted-foreground">
                    <Calendar className="mb-2 h-8 w-8 text-muted-foreground/40" />
                    <p className="font-medium text-foreground">No tasks scheduled for today</p>
                    <p className="mt-1 text-[11px]">
                      Add tasks in Day Planner or drag from your unscheduled inbox.
                    </p>
                    <Button asChild size="sm" variant="outline" className="mt-3 text-xs">
                      <Link href="/planner/day">Plan Today</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Carry-Forward Tasks Alert (if any) */}
            {carryForwardTasks.length > 0 && (
              <Card className="border border-amber-500/30 bg-amber-500/[0.03] shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">Carried Forward</CardTitle>
                      <CardDescription className="text-xs">
                        {carryForwardTasks.length} task{carryForwardTasks.length === 1 ? "" : "s"}{" "}
                        from previous days remaining visible
                      </CardDescription>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                    <Link href="/planner/day">Review on Today&apos;s Plan</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2">
                  {carryForwardTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-amber-500/20 bg-background/80 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">{task.title}</p>
                        <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                          Originally scheduled: {task.scheduledDate}
                        </span>
                      </div>
                      <Badge
                        variant="outline"
                        className="border-amber-500/40 text-amber-700 dark:text-amber-400 text-[10px] shrink-0"
                      >
                        Carried over
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Multi-Horizon Focus (Week & Month) */}
            <Card className="border border-border/80 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Commitments & Objectives</CardTitle>
                  <CardDescription className="text-xs">
                    Higher-level horizons aligned with your daily work
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
                  <Link href="/planner/week">
                    View Week
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Week */}
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Compass className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      This Week ({weekKey})
                    </span>
                  </div>
                  {weekTasks.length > 0 ? (
                    <div className="space-y-1.5">
                      {weekTasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md bg-muted/30 px-3 py-1.5 text-xs"
                        >
                          <span className="truncate text-foreground/90">{t.title}</span>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {t.completed ? "Done ✓" : "Committed"}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">
                      No commitments added for this week yet.
                    </p>
                  )}
                </div>

                {/* Month */}
                {monthTasks.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Target className="h-3.5 w-3.5 text-blue-500" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        This Month ({monthKey})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {monthTasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md bg-muted/30 px-3 py-1.5 text-xs"
                        >
                          <span className="truncate text-foreground/90">{t.title}</span>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {t.completed ? "Done ✓" : "Objective"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Expense Tracker & Unscheduled Tasks (5 cols) */}
          <div className="space-y-6 lg:col-span-5">
            {/* Expense Tracker Snapshot */}
            <Card className="border border-border/80 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Expense Tracker</CardTitle>
                  <CardDescription className="text-xs">
                    Money lent & repayment status
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
                  <Link href="/expenses">
                    All Expenses
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {borrowerExpenses.length > 0 ? (
                  borrowerExpenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="rounded-lg border border-border/60 bg-card p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{exp.personName}</span>
                        <Badge
                          variant={
                            exp.status === "FULLY_REPAID"
                              ? "secondary"
                              : exp.status === "PARTIALLY_REPAID"
                                ? "outline"
                                : "destructive"
                          }
                          className="text-[10px]"
                        >
                          {exp.status === "FULLY_REPAID"
                            ? "Fully Repaid"
                            : exp.status === "PARTIALLY_REPAID"
                              ? "Partially Repaid"
                              : "Pending"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                        <span>Lent: {formatCurrency(exp.amount)}</span>
                        <span>Repaid: {formatCurrency(exp.repaidAmount)}</span>
                        <span className="font-semibold text-foreground">
                          Due: {formatCurrency(exp.remainingBalance)}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-center text-xs text-muted-foreground">
                    <HandCoins className="mb-2 h-6 w-6 text-muted-foreground/40" />
                    <p className="font-medium text-foreground">No expense records yet</p>
                    <p className="mt-1 text-[11px]">
                      Track money lent to friends or colleagues with multi-loan history.
                    </p>
                    <Button asChild size="sm" variant="outline" className="mt-3 text-xs">
                      <Link href="/expenses">Record First Transaction</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Unscheduled Backlog Holding Area */}
            <Card className="border border-border/80 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Unscheduled Tasks</CardTitle>
                  <CardDescription className="text-xs">
                    Inbox holding area ({unscheduledTotalCount} total)
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
                  <Link href="/planner/day">
                    Open in Planner
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {unscheduledTasks.length > 0 ? (
                  unscheduledTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card/60 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">{t.title}</p>
                        {t.estimatedMinutes ? (
                          <span className="text-[10px] text-muted-foreground">
                            {t.estimatedMinutes}m estimate
                          </span>
                        ) : null}
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        Inbox
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-center text-xs text-muted-foreground">
                    <Inbox className="mb-2 h-6 w-6 text-muted-foreground/40" />
                    <p className="font-medium text-foreground">Inbox is empty</p>
                    <p className="mt-1 text-[11px]">
                      Drop tasks here without assigning a date to tackle them later.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
