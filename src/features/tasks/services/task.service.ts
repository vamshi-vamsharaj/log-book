
import { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { currentPeriodKey, getPeriodRange, higherLevels, isValidPeriodKey, localDateKey, overlappingPeriodKeys, periodKeyFor } from "@/lib/period";
import { sanitizeDescription } from "@/lib/description";
import { parseDayOrders } from "@/lib/task-order";
import * as repo from "@/features/tasks/repositories/task.repository";
import type {
  BreakDownTaskInput,
  CreateTaskInput,
  ImportTaskInput,
  MoveTaskInput,
  UpdateTaskInput,
} from "@/features/tasks/validations/task.validation";
import type { DeriveTaskInput } from "@/features/tasks/schemas/task.schema";
import type { PlanningLevel } from "@/lib/period";

/** Bring an existing task into `level`/`periodKey` as a linked (not duplicated)
 * task: creates a NEW row for the target period that points back at the
 * original via `sourceTaskId`/`sourceLinkType: "IMPORTED"`. Refuses to
 * create a second import of the same source into the same period. */
export async function importTask(userId: string, input: ImportTaskInput) {
  const source = await repo.findOwnedTask(userId, input.sourceTaskId);
  if (!source || source.deletedAt) {
    throw AppError.notFound("Task to import was not found");
  }

  const existingImports = await repo.listDerivedFrom(source.id, userId);
  const duplicate = existingImports.find(
    (task) =>
      task.level === input.level && task.periodKey === input.periodKey && task.sourceLinkType === "IMPORTED",
  );
  if (duplicate) {
    throw AppError.conflict("This item has already been imported into that period");
  }

  const order = await repo.nextOrder(userId, input.level, input.periodKey);

  return repo.createTask({
    userId,
    level: input.level,
    periodKey: input.periodKey,
    title: input.title ?? source.title,
    order,
    ...(input.level === "DAY" ? { scheduledDate: input.periodKey } : {}),
    sourceTaskId: source.id,
    sourceLinkType: "IMPORTED",
  });
}

/** Move an existing task to a different level/period IN PLACE — same row,
 * same id, same history; no duplication, no source link (this is not an
 * import, it's a relocation of the one task). */
export async function moveTask(userId: string, taskId: string, input: MoveTaskInput) {
  const existing = await repo.findOwnedTask(userId, taskId);
  if (!existing || existing.deletedAt) {
    throw AppError.notFound("Task not found");
  }

  const order = await repo.nextOrder(userId, input.level, input.periodKey);

  return repo.updateTask(taskId, {
    level: input.level,
    periodKey: input.periodKey,
    order,
    ...(input.level !== "DAY" ? { scheduledDate: null, scheduledTime: null } : {}),
  });
}

/** Break a higher-level objective into several smaller linked tasks at
 * (usually lower) levels, each pointing back at the source via
 * `sourceLinkType: "BROKEN_DOWN"`. The source task itself is left untouched
 * so it still represents the overall objective. */
export async function breakDownTask(userId: string, taskId: string, input: BreakDownTaskInput) {
  const source = await repo.findOwnedTask(userId, taskId);
  if (!source || source.deletedAt) {
    throw AppError.notFound("Task not found");
  }

  return repo.runInTransaction(async (tx) => {
    const created = [];
    const orderCursor = new Map<string, number>();

    for (const item of input.items) {
      const cacheKey = `${item.level}:${item.periodKey}`;
      const order = orderCursor.has(cacheKey)
        ? orderCursor.get(cacheKey)!
        : await repo.nextOrder(userId, item.level, item.periodKey, tx);
      orderCursor.set(cacheKey, order + 1);

      const task = await repo.createTask(
        {
          userId,
          level: item.level,
          periodKey: item.periodKey,
          title: item.title,
          scheduledDate: item.scheduledDate ?? null,
          order,
          sourceTaskId: source.id,
          sourceLinkType: "BROKEN_DOWN",
        },
        tx,
      );
      created.push(task);
    }

    return created;
  });
}

/** Surfaces unfinished tasks from every HIGHER planning level whose period
 * overlaps `level`/`periodKey` — e.g. opening the Day planner surfaces
 * unfinished Week/Month/Quarter/Six-Month/Year items covering that day.
 * Purely advisory: nothing here writes anything or auto-populates the
 * planner; the caller decides whether to Import or Break Down. */
export async function getRecommendations(userId: string, level: PlanningLevel, periodKey: string) {
  const levelsAbove = higherLevels(level);
  if (levelsAbove.length === 0) return [];

  const ownRange = getPeriodRange(level, periodKey);
  if (!ownRange) return [];

  const results: Array<{ level: PlanningLevel; tasks: repo.TaskRow[] }> = [];

  for (const higherLevel of levelsAbove) {
    const keys = overlappingPeriodKeys(higherLevel, ownRange.start, ownRange.end);
    if (keys.length === 0) continue;
    const tasks = await repo.listUnfinishedInPeriod(userId, higherLevel, keys);
    if (tasks.length > 0) {
      results.push({ level: higherLevel, tasks });
    }
  }

  return results;
}

export async function createTask(userId: string, input: CreateTaskInput) {
  // Default scheduledDate to periodKey for DAY-level tasks unless explicitly passed as null (unscheduled)
  const resolvedScheduledDate =
    input.scheduledDate !== undefined
      ? input.scheduledDate
      : input.level === "DAY"
        ? input.periodKey
        : null;

  // Timestamp-based ordering skips an extra SELECT round-trip before INSERT:
  // unscheduled inbox items use negative timestamps so newest appear at the top;
  // scheduled/horizon tasks use positive timestamps so newest appear at the bottom.
  const order =
    input.level === "DAY" && resolvedScheduledDate === null ? -Date.now() : Date.now();

  return repo.createTask({
    userId,
    level: input.level,
    periodKey: input.periodKey,
    title: input.title,
    order,
    scheduledDate: resolvedScheduledDate,
    scheduledTime: input.scheduledTime ?? null,
    estimatedMinutes: input.estimatedMinutes ?? null,
    description: repo.toDescriptionJson(sanitizeDescription(input.description)),
  });
}

export async function reorderTasks(userId: string, orderedIds: string[], date?: string) {
  const seen = new Set<string>();
  const cleanIds = orderedIds.filter((id) => {
    if (id.startsWith("temp-") || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (cleanIds.length === 0) return { success: true };

  if (!date) {
    await repo.applyBatchTaskUpdates(
      cleanIds.map((taskId, index) => ({ taskId, userId, order: index })),
    );
    return { success: true };
  }

  const existingRows = await repo.findOwnedTasksForReorder(userId, cleanIds);
  const byId = new Map(existingRows.map((row) => [row.id, row]));

  const updates: Array<{
    taskId: string;
    userId: string;
    order?: number;
    dayOrders: Prisma.InputJsonValue;
  }> = [];

  cleanIds.forEach((taskId, index) => {
    const existing = byId.get(taskId);
    if (!existing) return;
    const nextDayOrders = {
      ...(parseDayOrders(existing.dayOrders) ?? {}),
      [date]: index,
    };
    updates.push({
      taskId,
      userId,
      ...(existing.scheduledDate === date ? { order: index } : {}),
      dayOrders: nextDayOrders as unknown as Prisma.InputJsonValue,
    });
  });

  if (updates.length > 0) {
    await repo.applyBatchTaskUpdates(updates);
  }

  return { success: true };
}

export async function listPeriodTasks(
  userId: string,
  level: PlanningLevel,
  periodKey: string,
  includeCompleted: boolean,
) {
  if (!isValidPeriodKey(level, periodKey)) {
    throw new AppError("Invalid period", 400, "VALIDATION_ERROR");
  }
  return repo.listPeriodTasks(userId, level, periodKey, includeCompleted);
}

export async function listMultiPeriodTasks(
  userId: string,
  periods: Array<{ level: PlanningLevel; periodKey: string }>,
) {
  return repo.listMultiPeriodTasks(userId, periods);
}

export async function listUnscheduledTasks(userId: string) {
  return repo.listUnscheduledTasks(userId);
}

async function assertOwnedActive(userId: string, taskId: string) {
  const task = await repo.findOwnedTask(userId, taskId);
  if (!task || task.deletedAt) {
    throw AppError.notFound("Task not found");
  }
  return task;
}

export async function getTask(userId: string, taskId: string) {
  return assertOwnedActive(userId, taskId);
}

export async function updateTask(userId: string, taskId: string, input: UpdateTaskInput) {
  const existing = await assertOwnedActive(userId, taskId);

  const data: Record<string, unknown> = { ...input };

  if (input.completed !== undefined) {
    data.completedAt = input.completed
      ? input.completedAt
        ? new Date(input.completedAt)
        : new Date()
      : null;
  } else if (input.completedAt !== undefined) {
    data.completedAt = input.completedAt ? new Date(input.completedAt) : null;
  }
  if (input.description !== undefined) {
    data.description = repo.toDescriptionJson(sanitizeDescription(input.description));
  }
  if (input.remindAt !== undefined) {
    data.remindAt = input.remindAt ? new Date(input.remindAt) : null;
  }
  if (input.scheduledDate !== undefined && input.scheduledDate !== existing.scheduledDate) {
    data.dayOrders = Prisma.DbNull;
  }
  if (input.scheduledDate !== undefined && input.scheduledDate !== null && existing.level === "DAY") {
    data.periodKey = input.scheduledDate;
  }

  return repo.updateTask(taskId, data);
}

export async function deleteTask(userId: string, taskId: string) {
  await assertOwnedActive(userId, taskId);
  return repo.softDeleteTask(taskId);
}

export async function restoreTask(userId: string, taskId: string) {
  const task = await repo.findOwnedTask(userId, taskId);
  if (!task) {
    throw AppError.notFound("Task not found");
  }
  return repo.restoreTask(taskId);
}

export async function createSubtask(userId: string, taskId: string, title: string) {
  await assertOwnedActive(userId, taskId);
  const order = await repo.nextSubtaskOrder(taskId);
  return repo.createSubtask(taskId, title, order);
}

export async function updateSubtask(
  userId: string,
  subtaskId: string,
  data: { title?: string; completed?: boolean; order?: number },
) {
  const subtask = await repo.findOwnedSubtask(userId, subtaskId);
  if (!subtask) {
    throw AppError.notFound("Subtask not found");
  }
  return repo.updateSubtask(subtaskId, data);
}

export async function deleteSubtask(userId: string, subtaskId: string) {
  const subtask = await repo.findOwnedSubtask(userId, subtaskId);
  if (!subtask) {
    throw AppError.notFound("Subtask not found");
  }
  return repo.deleteSubtask(subtaskId);
}

export function todayPeriodKey(level: PlanningLevel): string {
  return currentPeriodKey(level, localDateKey());
}

export async function completeTask(userId: string, taskId: string) {
  const task = await assertOwnedActive(userId, taskId);
  return repo.updateTask(task.id, {
    completed: true,
    completedAt: new Date(),
  });
}

export async function reopenTask(userId: string, taskId: string) {
  const task = await assertOwnedActive(userId, taskId);
  return repo.updateTask(task.id, { completed: false, completedAt: null });
}

export async function cancelTask(userId: string, taskId: string) {
  const task = await assertOwnedActive(userId, taskId);
  return repo.updateTask(task.id, { completed: false, deletedAt: new Date() });
}

export async function archiveTask(userId: string, taskId: string) {
  const task = await assertOwnedActive(userId, taskId);
  return repo.softDeleteTask(task.id);
}

/** Mark a task as intentionally skipped for its scheduled occurrence.
 * Unlike completing, this does NOT mark it done and does NOT affect
 * completion statistics. */
export async function skipTask(userId: string, taskId: string, skipDate?: string) {
  const task = await assertOwnedActive(userId, taskId);
  const skippedAt = skipDate ? new Date(`${skipDate}T12:00:00.000Z`) : new Date();
  return repo.updateTask(task.id, { skippedAt });
}

/** Remove a previous skip, making the task outstanding again. */
export async function unskipTask(userId: string, taskId: string) {
  const task = await assertOwnedActive(userId, taskId);
  return repo.updateTask(task.id, { skippedAt: null });
}

export async function deriveTask(userId: string, taskId: string, input: DeriveTaskInput) {
  const source = await assertOwnedActive(userId, taskId);
  const today = localDateKey();
  const level = input.level ?? "DAY";
  const periodKey = periodKeyFor(level, today);
  const order = await repo.nextOrder(userId, level, periodKey);

  return repo.createTask({
    userId,
    level,
    periodKey,
    title: input.title ?? source.title,
    order,
    scheduledDate: input.scheduledDate ? input.scheduledDate.toISOString().slice(0, 10) : null,
    sourceTaskId: source.id,
    sourceLinkType: "BROKEN_DOWN",
  });
}

export async function getWeekSuggestions(userId: string, date: Date) {
  const dateKey = localDateKey(date);
  const weekKey = periodKeyFor("WEEK", dateKey);
  const range = getPeriodRange("WEEK", weekKey);

  if (!range) return [];

  const levelsAbove = higherLevels("DAY");
  const results: Array<{ level: PlanningLevel; tasks: repo.TaskRow[] }> = [];

  for (const level of levelsAbove) {
    const keys = overlappingPeriodKeys(level, range.start, range.end);
    if (keys.length === 0) continue;
    const tasks = await repo.listUnfinishedInPeriod(userId, level, keys);
    if (tasks.length > 0) {
      results.push({ level, tasks });
    }
  }

  return results;
}
