import "server-only";

import { db } from "@/lib/db";
import { addDays, localDateKey, PLANNING_LEVELS, type PlanningLevel } from "@/lib/period";
import * as expenseService from "@/features/expenses/services/expense.service";
import type { ExpenseStatsDTO } from "@/features/expenses/types";

export interface HorizonStat {
  level: PlanningLevel;
  total: number;
  completed: number;
  pending: number;
  rate: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  scheduled: number;
  completed: number;
}

export interface AnalyticsSummary {
  totalTasks: number;
  completedTasks: number;
  activeTasks: number;
  skippedTasks: number;
  carriedForwardCount: number;
  completionRate: number;
  todayTotal: number;
  todayCompleted: number;
  totalTrackedSeconds: number;
  totalEstimatedMinutes: number;
  horizonStats: HorizonStat[];
  dailyActivity: DailyActivityPoint[];
  expenseStats: ExpenseStatsDTO;
}

export async function getAnalyticsSummary(userId: string): Promise<AnalyticsSummary> {
  const today = localDateKey();

  const [tasks, timeAgg, expenseStats] = await Promise.all([
    db.task.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        level: true,
        periodKey: true,
        completed: true,
        completedAt: true,
        scheduledDate: true,
        estimatedMinutes: true,
        skippedAt: true,
      },
    }),
    db.taskTimeEntry.aggregate({
      where: { task: { userId, deletedAt: null }, durationSeconds: { not: null } },
      _sum: { durationSeconds: true },
    }),
    expenseService.getExpenseStats(userId),
  ]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const skippedTasks = tasks.filter((t) => Boolean(t.skippedAt) && !t.completed).length;
  const activeTasks = totalTasks - completedTasks - skippedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const carriedForwardCount = tasks.filter(
    (t) =>
      t.level === "DAY" &&
      Boolean(t.scheduledDate) &&
      t.scheduledDate! < today &&
      !t.completed &&
      !t.skippedAt,
  ).length;

  const todayTasks = tasks.filter((t) => t.level === "DAY" && t.scheduledDate === today);
  const todayTotal = todayTasks.length;
  const todayCompleted = todayTasks.filter((t) => t.completed).length;

  const totalTrackedSeconds = timeAgg._sum.durationSeconds ?? 0;
  const totalEstimatedMinutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes ?? 0), 0);

  const horizonStats: HorizonStat[] = PLANNING_LEVELS.map((level) => {
    const group = tasks.filter((t) => t.level === level);
    const total = group.length;
    const completed = group.filter((t) => t.completed).length;
    return {
      level,
      total,
      completed,
      pending: total - completed,
      rate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  // Build 14-day trend ending today
  const dailyActivity: DailyActivityPoint[] = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    const dateKey = addDays(today, offset);
    const [, m, d] = dateKey.split("-");
    const label = `${Number(m)}/${Number(d)}`;

    const scheduled = tasks.filter(
      (t) => t.level === "DAY" && t.scheduledDate === dateKey,
    ).length;

    const completed = tasks.filter((t) => {
      if (!t.completed) return false;
      if (t.completedAt) {
        return localDateKey(t.completedAt) === dateKey;
      }
      return t.scheduledDate === dateKey;
    }).length;

    dailyActivity.push({ dateKey, label, scheduled, completed });
  }

  return {
    totalTasks,
    completedTasks,
    activeTasks,
    skippedTasks,
    carriedForwardCount,
    completionRate,
    todayTotal,
    todayCompleted,
    totalTrackedSeconds,
    totalEstimatedMinutes,
    horizonStats,
    dailyActivity,
    expenseStats,
  };
}
