import "server-only";

import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";

import { db } from "@/lib/db";
import type { RichTextDoc } from "@/lib/description";
import { addDays, localDateKey, type PlanningLevel } from "@/lib/period";
import { compareTasksForDate } from "@/lib/task-order";

type Tx = PrismaClient | Prisma.TransactionClient;

/** Converts a sanitized rich-text doc into the shape Prisma's generated
 * types require for a `Json?` column: `undefined` leaves the field
 * untouched, `null` writes an explicit SQL NULL, and a doc is narrowed to
 * `InputJsonValue` (safe because `sanitizeDescription` already guarantees
 * the shape is plain, serializable JSON). */
export function toDescriptionJson(
  doc: RichTextDoc | null | undefined,
): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue | undefined {
  if (doc === undefined) return undefined;
  if (doc === null) return Prisma.JsonNull;
  return doc as unknown as Prisma.InputJsonValue;
}

export const TASK_SELECT = {
  id: true,
  userId: true,
  level: true,
  periodKey: true,
  order: true,
  dayOrders: true,
  title: true,
  description: true,
  completed: true,
  completedAt: true,
  estimatedMinutes: true,
  scheduledDate: true,
  scheduledTime: true,
  remindAt: true,
  sourceTaskId: true,
  sourceLinkType: true,
  skippedAt: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  subtasks: {
    orderBy: { order: "asc" as const },
    select: { id: true, title: true, completed: true, order: true },
  },
} satisfies Prisma.TaskSelect;

export type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>;

export function findOwnedTask(userId: string, taskId: string, tx: Tx = db) {
  return tx.task.findFirst({
    where: { id: taskId, userId },
    select: TASK_SELECT,
  });
}

/** Alias used by service-layer helpers that check task ownership. */
export const findTaskById = findOwnedTask;

export async function listPeriodTasks(
  userId: string,
  level: PlanningLevel,
  periodKey: string,
  includeCompleted: boolean,
  tx: Tx = db,
) {
  if (level !== "DAY") {
    return tx.task.findMany({
      where: {
        userId,
        level,
        periodKey,
        deletedAt: null,
        ...(includeCompleted ? {} : { completed: false }),
      },
      select: TASK_SELECT,
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });
  }

  const today = localDateKey();
  const isViewingTodayDayPlanner = periodKey === today;
  const periodCutoff = new Date(`${addDays(periodKey, -1)}T00:00:00.000Z`);

  const rows = await tx.task.findMany({
    where: {
      userId,
      level: "DAY",
      deletedAt: null,
      scheduledDate: { not: null },
      OR: [
        { periodKey, ...(includeCompleted ? {} : { completed: false }) },
        ...(isViewingTodayDayPlanner
          ? [
              {
                periodKey: { lt: today },
                completed: false,
                OR: [{ skippedAt: null }, { skippedAt: { gte: periodCutoff } }],
              },
            ]
          : []),
        ...(includeCompleted
          ? [
              {
                periodKey: { lt: periodKey },
                completed: true,
                completedAt: { gte: periodCutoff },
              },
            ]
          : []),
      ],
    },
    select: TASK_SELECT,
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });

  const filtered = rows.filter((row) => {
    if (row.periodKey >= periodKey) return true;
    if (row.completed) {
      return Boolean(row.completedAt) && localDateKey(row.completedAt!) === periodKey;
    }
    if (!isViewingTodayDayPlanner) return false;
    // Keep tasks skipped today visible on Today Planner; hide tasks skipped before today
    return !row.skippedAt || localDateKey(row.skippedAt) >= today;
  });

  return filtered.sort((a, b) => compareTasksForDate(a, b, periodKey));
}

export function listMultiPeriodTasks(
  userId: string,
  periods: Array<{ level: PlanningLevel; periodKey: string }>,
  tx: Tx = db,
) {
  if (periods.length === 0) return Promise.resolve([]);
  return tx.task.findMany({
    where: {
      userId,
      deletedAt: null,
      OR: periods.map(({ level, periodKey }) => ({ level, periodKey })),
    },
    select: TASK_SELECT,
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export function listUnscheduledTasks(userId: string, tx: Tx = db) {
  return tx.task.findMany({
    where: {
      userId,
      level: "DAY",
      scheduledDate: null,
      deletedAt: null,
      completed: false,
    },
    select: TASK_SELECT,
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
}

export function listUnfinishedInPeriod(
  userId: string,
  level: PlanningLevel,
  periodKeys: string[],
  tx: Tx = db,
) {
  return tx.task.findMany({
    where: {
      userId,
      level,
      periodKey: { in: periodKeys },
      deletedAt: null,
      completed: false,
    },
    select: TASK_SELECT,
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export function listDerivedFrom(sourceTaskId: string, userId: string, tx: Tx = db) {
  return tx.task.findMany({
    where: { sourceTaskId, userId, deletedAt: null },
    select: { id: true, level: true, periodKey: true, sourceLinkType: true },
  });
}

export async function nextOrder(
  userId: string,
  level: PlanningLevel,
  periodKey: string,
  tx: Tx = db,
): Promise<number> {
  const last = await tx.task.findFirst({
    where: { userId, level, periodKey, deletedAt: null },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  return (last?.order ?? -1) + 1;
}

export function createTask(
  data: Prisma.TaskUncheckedCreateInput,
  tx: Tx = db,
) {
  return tx.task.create({ data, select: TASK_SELECT });
}

export function updateTask(
  taskId: string,
  data: Prisma.TaskUpdateInput,
  tx: Tx = db,
) {
  return tx.task.update({ where: { id: taskId }, data, select: TASK_SELECT });
}

export function softDeleteTask(taskId: string, tx: Tx = db) {
  return tx.task.update({
    where: { id: taskId },
    data: { deletedAt: new Date() },
    select: { id: true, deletedAt: true },
  });
}

export function restoreTask(taskId: string, tx: Tx = db) {
  return tx.task.update({
    where: { id: taskId },
    data: { deletedAt: null },
    select: TASK_SELECT,
  });
}

export function runInTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return db.$transaction(fn);
}

export function findOwnedTasksForReorder(userId: string, taskIds: string[], tx: Tx = db) {
  return tx.task.findMany({
    where: { id: { in: taskIds }, userId, deletedAt: null },
    select: { id: true, scheduledDate: true, dayOrders: true },
  });
}

export function applyBatchTaskUpdates(
  updates: Array<{
    taskId: string;
    userId: string;
    order?: number;
    dayOrders?: Prisma.InputJsonValue;
  }>,
) {
  return db.$transaction(
    updates.map((u) =>
      db.task.updateMany({
        where: { id: u.taskId, userId: u.userId, deletedAt: null },
        data: {
          ...(u.order !== undefined ? { order: u.order } : {}),
          ...(u.dayOrders !== undefined ? { dayOrders: u.dayOrders } : {}),
        },
      }),
    ),
  );
}

export function createSubtask(taskId: string, title: string, order: number, tx: Tx = db) {
  return tx.subtask.create({ data: { taskId, title, order } });
}

export function findOwnedSubtask(userId: string, subtaskId: string, tx: Tx = db) {
  return tx.subtask.findFirst({
    where: { id: subtaskId, task: { userId } },
    select: { id: true, taskId: true, title: true, completed: true, order: true },
  });
}

export function updateSubtask(subtaskId: string, data: Prisma.SubtaskUpdateInput, tx: Tx = db) {
  return tx.subtask.update({ where: { id: subtaskId }, data });
}

export function deleteSubtask(subtaskId: string, tx: Tx = db) {
  return tx.subtask.delete({ where: { id: subtaskId } });
}

export function nextSubtaskOrder(taskId: string, tx: Tx = db) {
  return tx.subtask
    .findFirst({ where: { taskId }, orderBy: { order: "desc" }, select: { order: true } })
    .then((last: { order: number } | null) => (last?.order ?? -1) + 1);
}
