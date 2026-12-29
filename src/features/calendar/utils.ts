import { addDays, localDateKey, weekdayIndex } from "@/lib/period";
import { compareTasksForDate } from "@/lib/task-order";
import type { CalendarTaskDTO } from "@/features/calendar/hooks/use-calendar-tasks";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const SHORT_MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const FULL_WEEKDAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Returns a date range for a month view — always 6 weeks. */
export function getMonthGrid(year: number, month: number): string[] {
  // month is 1-indexed
  const firstDateKey = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;

  // ISO weekday index of the first day (0=Mon, 6=Sun)
  const startDow = weekdayIndex(firstDateKey);

  // Start grid from the Monday of the first week
  const gridStart = addDays(firstDateKey, -startDow);

  // Always render 6 weeks (42 days) for a stable layout
  const dates: string[] = [];
  for (let i = 0; i < 42; i++) {
    dates.push(addDays(gridStart, i));
  }
  return dates;
}

/** Returns all 7 days of the ISO week containing `dateKey`. */
export function getWeekDays(dateKey: string): string[] {
  const dow = weekdayIndex(dateKey);
  const monday = addDays(dateKey, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** "YYYY-MM-DD" → { year, month (1-indexed), day } */
export function parseDateParts(dateKey: string) {
  const parts = dateKey.split("-");
  return {
    year: Number(parts[0]),
    month: Number(parts[1]),
    day: Number(parts[2]),
  };
}

/** Today's date key ("YYYY-MM-DD"). */
export { localDateKey as todayKey };

/** Group tasks by scheduledDate for O(1) day-lookup. */
export function groupTasksByDate(
  tasks: CalendarTaskDTO[],
  today: string,
): Map<string, CalendarTaskDTO[]> {
  const map = new Map<string, CalendarTaskDTO[]>();
  for (const task of tasks) {
    // Carried-forward tasks appear on today (and every future day in range)
    // but we always anchor them to the current view day handled by the caller.
    const dateKey = task.isCarriedForward
      ? today // render on today so the caller can decide placement
      : (task.scheduledDate ?? "");
    if (!dateKey) continue;
    const list = map.get(dateKey) ?? [];
    list.push(task);
    map.set(dateKey, list);
  }
  return map;
}

/** Returns the local date key ("YYYY-MM-DD") when a task was skipped, or null. */
export function getSkipDateKey(task: { skippedAt: string | null }): string | null {
  if (!task.skippedAt) return null;
  return localDateKey(new Date(task.skippedAt));
}

/** Returns the local date key ("YYYY-MM-DD") when a task was completed, or null. */
export function getCompletedDateKey(task: {
  completed: boolean;
  completedAt: string | null;
  scheduledDate?: string | null;
}): string | null {
  if (!task.completed) return null;
  if (task.completedAt) return localDateKey(new Date(task.completedAt));
  return task.scheduledDate ?? null;
}

/** Whether a task is considered completed on a specific calendar date (`dateKey`). */
export function isTaskCompletedOnDate(
  task: { completed: boolean; completedAt: string | null; scheduledDate?: string | null },
  dateKey?: string,
): boolean {
  if (!task.completed) return false;
  if (!dateKey) return true;
  return getCompletedDateKey(task) === dateKey;
}

/** Returns tasks visible on a given day sorted by date-effective order:
 *  1. Tasks originally scheduled for that day (always preserved on their created day).
 *  2. Carried-forward days after `scheduledDate` up through `today`, stopping after
 *     the day a task was skipped or completed (so intermediate days stay carried, and
 *     only the completion day shows completed).
 */
export function getTasksForDay(
  tasks: CalendarTaskDTO[],
  dateKey: string,
  today: string,
): CalendarTaskDTO[] {
  return tasks
    .filter((task) => {
      if (!task.scheduledDate) return false;
      // 1. Task originally scheduled for this date
      if (task.scheduledDate === dateKey) return true;
      // 2. Carried-forward days (after original date, up through today)
      if (task.scheduledDate < dateKey && dateKey <= today) {
        const completedDate = getCompletedDateKey(task);
        if (completedDate) {
          return dateKey <= completedDate;
        }
        const skipDate = getSkipDateKey(task);
        if (!skipDate || dateKey <= skipDate) {
          return true;
        }
      }
      return false;
    })
    .sort((a, b) => compareTasksForDate(a, b, dateKey));
}

/** Computes a reordered ID list when moving `draggedId` before or after `targetId`. */
export function computeReorderedIds(
  currentIds: string[],
  draggedId: string,
  targetId: string,
  position: "before" | "after",
): string[] | null {
  if (draggedId === targetId) return null;
  if (!currentIds.includes(draggedId) || !currentIds.includes(targetId)) {
    return null;
  }

  const without = currentIds.filter((id) => id !== draggedId);
  const targetIndex = without.indexOf(targetId);
  const insertIndex = position === "after" ? targetIndex + 1 : targetIndex;
  without.splice(insertIndex, 0, draggedId);

  const changed = without.some((id, index) => id !== currentIds[index]);
  return changed ? without : null;
}

/**
 * Resolves a drop inside a list container (including gaps, top header, or bottom padding)
 * to a reordered ID list by comparing pointer Y against `[data-reorder-id]` elements.
 */
export function computeContainerReorderDrop(
  container: Element,
  clientY: number,
  currentIds: string[],
  draggedId: string,
): string[] | null {
  if (!currentIds.includes(draggedId) || currentIds.length < 2) return null;

  const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-reorder-id]"))
    .map((el) => ({ id: el.dataset.reorderId ?? "", rect: el.getBoundingClientRect() }))
    .filter((item) => item.id && currentIds.includes(item.id));

  if (nodes.length === 0) return null;

  for (const node of nodes) {
    const midY = node.rect.top + node.rect.height / 2;
    if (clientY < midY) {
      return computeReorderedIds(currentIds, draggedId, node.id, "before");
    }
  }

  const lastNode = nodes[nodes.length - 1]!;
  return computeReorderedIds(currentIds, draggedId, lastNode.id, "after");
}

/** Format time from "HH:mm" to "h:mm AM/PM" */
export function formatTime(time: string): string {
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Format duration in minutes to human-readable "1h 30m" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}
