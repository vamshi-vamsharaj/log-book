import { dateKeyToUtcDate, isValidDateKey } from "@/lib/period";

export type DayOrderMap = Record<string, number>;

const DAY_MS = 86_400_000;

/** Safely parses a sparse `{ "YYYY-MM-DD": number }` override map from unknown JSON. */
export function parseDayOrders(raw: unknown): DayOrderMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const result: DayOrderMap = {};
  let hasAny = false;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidDateKey(k) && typeof v === "number" && Number.isFinite(v)) {
      result[k] = v;
      hasAny = true;
    }
  }
  return hasAny ? result : null;
}

/**
 * Returns the effective sort order for a task on `dateKey`.
 * Looks up the most recent override in `dayOrders` on or before `dateKey`, falling
 * back to `task.order`. Reordering on `dateKey` only applies from `dateKey` forward
 * so earlier carried days preserve their existing order.
 */
export function getEffectiveOrderForDate(
  task: { order: number; dayOrders?: unknown },
  dateKey?: string,
): number {
  if (!dateKey) return task.order;
  const map = parseDayOrders(task.dayOrders);
  if (!map) return task.order;

  let bestDate = "";
  let bestOrder: number | null = null;
  for (const [k, v] of Object.entries(map)) {
    if (k <= dateKey && k > bestDate) {
      bestDate = k;
      bestOrder = v;
    }
  }
  return bestOrder ?? task.order;
}

export function compareTasksForDate(
  a: {
    id: string;
    order: number;
    dayOrders?: unknown;
    scheduledTime: string | null;
    createdAt: string | Date;
  },
  b: {
    id: string;
    order: number;
    dayOrders?: unknown;
    scheduledTime: string | null;
    createdAt: string | Date;
  },
  dateKey?: string,
): number {
  const orderDiff =
    getEffectiveOrderForDate(a, dateKey) - getEffectiveOrderForDate(b, dateKey);
  if (orderDiff !== 0) return orderDiff;

  const aTime = a.scheduledTime ?? "\uffff";
  const bTime = b.scheduledTime ?? "\uffff";
  if (aTime !== bTime) return aTime < bTime ? -1 : 1;

  const aCreated = a.createdAt instanceof Date ? a.createdAt.getTime() : Date.parse(a.createdAt);
  const bCreated = b.createdAt instanceof Date ? b.createdAt.getTime() : Date.parse(b.createdAt);
  if (aCreated !== bCreated) return aCreated - bCreated;

  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Integer count of days a task has been carried from `originDate` to `targetDate`. */
export function getDaysCarried(originDate: string | null | undefined, targetDate: string): number {
  if (!originDate || !isValidDateKey(originDate) || !isValidDateKey(targetDate)) return 0;
  if (originDate >= targetDate) return 0;
  const diffMs = dateKeyToUtcDate(targetDate).getTime() - dateKeyToUtcDate(originDate).getTime();
  return Math.max(0, Math.round(diffMs / DAY_MS));
}
