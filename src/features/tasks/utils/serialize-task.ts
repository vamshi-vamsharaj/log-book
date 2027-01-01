import { sanitizeDescription } from "@/lib/description";
import { parseDayOrders } from "@/lib/task-order";
import type { TaskDTO } from "@/features/tasks/hooks/use-planner-tasks";
import type { TaskRow } from "@/features/tasks/repositories/task.repository";

/** Converts a Prisma TaskRow (with Date objects) into a JSON-safe TaskDTO for RSC -> Client props. */
export function serializeTaskDTO(row: TaskRow): TaskDTO {
  return {
    id: row.id,
    userId: row.userId,
    level: row.level,
    periodKey: row.periodKey,
    order: row.order,
    dayOrders: parseDayOrders(row.dayOrders),
    title: row.title,
    description: sanitizeDescription(row.description),
    completed: row.completed,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    estimatedMinutes: row.estimatedMinutes,
    scheduledDate: row.scheduledDate,
    scheduledTime: row.scheduledTime,
    remindAt: row.remindAt ? row.remindAt.toISOString() : null,
    sourceTaskId: row.sourceTaskId,
    sourceLinkType: row.sourceLinkType,
    skippedAt: row.skippedAt ? row.skippedAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    subtasks: row.subtasks,
  };
}
