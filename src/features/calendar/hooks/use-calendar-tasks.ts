"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { localDateKey } from "@/lib/period";
import { compareTasksForDate } from "@/lib/task-order";
import { useUndo } from "@/contexts/undo-context";
import type { TaskDTO } from "@/features/tasks/hooks/use-planner-tasks";

export interface CalendarTaskDTO extends TaskDTO {
  isCarriedForward: boolean;
  originalDate: string;
}

const calendarKeys = {
  range: (start: string, end: string) => ["calendar", "tasks", start, end] as const,
};

type Snapshot = {
  calendar: Array<[readonly unknown[], CalendarTaskDTO[] | undefined]>;
  tasks: Array<[readonly unknown[], TaskDTO[] | undefined]>;
};

function snapshotCaches(queryClient: ReturnType<typeof useQueryClient>): Snapshot {
  return {
    calendar: queryClient.getQueriesData<CalendarTaskDTO[]>({ queryKey: ["calendar", "tasks"] }),
    tasks: queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["tasks"] }),
  };
}

function restoreSnapshot(queryClient: ReturnType<typeof useQueryClient>, snapshot?: Snapshot) {
  if (!snapshot) return;
  for (const [key, data] of snapshot.calendar) {
    queryClient.setQueryData(key, data);
  }
  for (const [key, data] of snapshot.tasks) {
    queryClient.setQueryData(key, data);
  }
}

function findTaskInSnapshot(snapshot: Snapshot, taskId: string): TaskDTO | undefined {
  for (const [, list] of snapshot.tasks) {
    const found = list?.find((t) => t.id === taskId);
    if (found) return found;
  }
  for (const [, list] of snapshot.calendar) {
    const found = list?.find((t) => t.id === taskId);
    if (found) return found;
  }
  return undefined;
}

function patchTaskInCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  taskId: string,
  updater: (task: TaskDTO) => TaskDTO,
) {
  const today = localDateKey();

  queryClient.setQueriesData<CalendarTaskDTO[]>(
    { queryKey: ["calendar", "tasks"] },
    (old) =>
      old?.map((task) => {
        if (task.id !== taskId) return task;
        const next = updater(task);
        return {
          ...next,
          isCarriedForward:
            next.scheduledDate !== null &&
            next.scheduledDate < today &&
            !next.completed &&
            !next.skippedAt,
          originalDate: next.scheduledDate ?? task.originalDate ?? "",
        };
      }),
  );

  queryClient.setQueriesData<TaskDTO[]>(
    { queryKey: ["tasks"] },
    (old) => old?.map((task) => (task.id === taskId ? updater(task) : task)),
  );
}

export function useCalendarTasks(startDate: string, endDate: string) {
  return useQuery({
    queryKey: calendarKeys.range(startDate, endDate),
    queryFn: () =>
      api.get<CalendarTaskDTO[]>(`/api/calendar/tasks?start=${startDate}&end=${endDate}`),
    enabled: Boolean(startDate && endDate),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });
}

export function useCalendarUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: {
      id: string;
      completed?: boolean;
      completedAt?: string | null;
      scheduledDate?: string | null;
      scheduledTime?: string | null;
      title?: string;
      estimatedMinutes?: number | null;
    }) => api.patch<TaskDTO>(`/api/tasks/${id}`, patch),
    onMutate: async ({ id, ...patch }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);

      patchTaskInCaches(queryClient, id, (task) => {
        const nextScheduledDate =
          patch.scheduledDate !== undefined ? patch.scheduledDate : task.scheduledDate;

        return {
          ...task,
          ...patch,
          scheduledDate: nextScheduledDate,
          ...(task.level === "DAY" && nextScheduledDate ? { periodKey: nextScheduledDate } : {}),
          ...(patch.completed !== undefined
            ? {
                completedAt: patch.completed
                  ? (patch.completedAt ?? new Date().toISOString())
                  : null,
              }
            : {}),
        };
      });

      // Unscheduled list only shows incomplete tasks
      if (patch.completed === true) {
        queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) =>
          old?.filter((task) => task.id !== id),
        );
      }

      return snapshot;
    },
    onError: (_err, _vars, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useCalendarDeleteTask() {
  const queryClient = useQueryClient();
  const { registerUndo } = useUndo();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/tasks/${id}`),
    onMutate: async (id) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);

      queryClient.setQueriesData<CalendarTaskDTO[]>(
        { queryKey: ["calendar", "tasks"] },
        (old) => old?.filter((task) => task.id !== id),
      );
      queryClient.setQueriesData<TaskDTO[]>(
        { queryKey: ["tasks"] },
        (old) => old?.filter((task) => task.id !== id),
      );

      return snapshot;
    },
    onError: (_err, _id, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSuccess: (_data, id) => {
      registerUndo({
        id,
        message: "Task deleted",
        undo: async () => {
          await api.post(`/api/tasks/${id}/restore`);
          queryClient.invalidateQueries({ queryKey: ["calendar"] });
          queryClient.invalidateQueries({ queryKey: ["tasks"] });
        },
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export type SkipTaskInput = string | { id: string; date?: string };

export function useSkipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SkipTaskInput) => {
      const id = typeof input === "string" ? input : input.id;
      const date = typeof input === "string" ? localDateKey() : (input.date ?? localDateKey());
      return api.post<TaskDTO>(`/api/tasks/${id}/skip`, { date });
    },
    onMutate: async (input) => {
      const id = typeof input === "string" ? input : input.id;
      const date = typeof input === "string" ? localDateKey() : (input.date ?? localDateKey());
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);
      const skippedAt = `${date}T12:00:00.000Z`;
      patchTaskInCaches(queryClient, id, (task) => ({ ...task, skippedAt }));
      return snapshot;
    },
    onError: (_err, _input, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useUnskipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<TaskDTO>(`/api/tasks/${id}/unskip`),
    onMutate: async (id) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);
      patchTaskInCaches(queryClient, id, (task) => ({ ...task, skippedAt: null }));
      return snapshot;
    },
    onError: (_err, _id, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useCalendarCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["create-task"],
    mutationFn: ({
      title,
      scheduledDate,
      scheduledTime,
    }: {
      title: string;
      scheduledDate: string;
      scheduledTime?: string;
    }) =>
      api.post<TaskDTO>("/api/tasks", {
        title,
        level: "DAY",
        periodKey: scheduledDate,
        scheduledDate,
        scheduledTime: scheduledTime || null,
      }),
    onMutate: async ({ title, scheduledDate, scheduledTime }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const today = localDateKey();
      const nowMs = Date.now();
      const tempId = `temp-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date(nowMs).toISOString();

      const optimisticTask: CalendarTaskDTO = {
        id: tempId,
        userId: "",
        level: "DAY",
        periodKey: scheduledDate,
        order: nowMs,
        title,
        description: null,
        completed: false,
        completedAt: null,
        estimatedMinutes: null,
        scheduledDate,
        scheduledTime: scheduledTime || null,
        remindAt: null,
        sourceTaskId: null,
        sourceLinkType: null,
        skippedAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        subtasks: [],
        isCarriedForward: scheduledDate < today,
        originalDate: scheduledDate,
      };

      queryClient.setQueriesData<CalendarTaskDTO[]>(
        { queryKey: ["calendar", "tasks"] },
        (old) => (old ? [...old, optimisticTask] : [optimisticTask]),
      );

      return { tempId };
    },
    onSuccess: (created, _vars, context) => {
      if (!context?.tempId) return;
      const today = localDateKey();
      queryClient.setQueriesData<CalendarTaskDTO[]>(
        { queryKey: ["calendar", "tasks"] },
        (old) =>
          old?.map((t) =>
            t.id === context.tempId
              ? {
                  ...created,
                  isCarriedForward:
                    Boolean(created.scheduledDate) &&
                    created.scheduledDate! < today &&
                    !created.completed &&
                    !created.skippedAt,
                  originalDate: created.scheduledDate ?? "",
                }
              : t,
          ),
      );
    },
    onError: (_err, _vars, context) => {
      if (context?.tempId) {
        queryClient.setQueriesData<CalendarTaskDTO[]>(
          { queryKey: ["calendar", "tasks"] },
          (old) => old?.filter((t) => t.id !== context.tempId),
        );
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ["create-task"] }) <= 1) {
        queryClient.invalidateQueries({ queryKey: ["calendar"] });
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }
    },
  });
}

export function useUnscheduledTasks(enabled = true) {
  return useQuery({
    queryKey: ["tasks", "unscheduled"],
    queryFn: () => api.get<TaskDTO[]>("/api/tasks/unscheduled"),
    staleTime: 30 * 1000,
    enabled,
  });
}

export function useCreateUnscheduledTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["create-task"],
    mutationFn: ({
      title,
      estimatedMinutes,
    }: {
      title: string;
      estimatedMinutes?: number | null;
    }) => api.post<TaskDTO>("/api/tasks/unscheduled", { title, estimatedMinutes }),
    onMutate: async ({ title, estimatedMinutes }) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", "unscheduled"] });
      const nowMs = Date.now();
      const tempId = `temp-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date(nowMs).toISOString();
      const today = localDateKey();

      const optimisticTask: TaskDTO = {
        id: tempId,
        userId: "",
        level: "DAY",
        periodKey: today,
        order: -nowMs,
        title,
        description: null,
        completed: false,
        completedAt: null,
        estimatedMinutes: estimatedMinutes ?? null,
        scheduledDate: null,
        scheduledTime: null,
        remindAt: null,
        sourceTaskId: null,
        sourceLinkType: null,
        skippedAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        subtasks: [],
      };

      queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) =>
        old ? [optimisticTask, ...old] : [optimisticTask],
      );

      return { tempId };
    },
    onSuccess: (created, _vars, context) => {
      if (!context?.tempId) return;
      queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) =>
        old?.map((t) => (t.id === context.tempId ? created : t)),
      );
    },
    onError: (_err, _vars, context) => {
      if (context?.tempId) {
        queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) =>
          old?.filter((t) => t.id !== context.tempId),
        );
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ["create-task"] }) <= 1) {
        queryClient.invalidateQueries({ queryKey: ["tasks", "unscheduled"] });
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }
    },
  });
}

export function useScheduleTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      scheduledDate,
      scheduledTime,
    }: {
      id: string;
      scheduledDate: string | null;
      scheduledTime?: string | null;
    }) =>
      api.patch<TaskDTO>(`/api/tasks/${id}`, {
        scheduledDate,
        scheduledTime: scheduledTime ?? null,
      }),
    onMutate: async ({ id, scheduledDate, scheduledTime }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["tasks", "unscheduled"] }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);

      const snapshot = snapshotCaches(queryClient);
      const foundTask = findTaskInSnapshot(snapshot, id);
      const today = localDateKey();

      if (!foundTask) {
        return snapshot;
      }

      const nextTime = scheduledTime !== undefined ? scheduledTime : null;
      const updatedBase: TaskDTO = {
        ...foundTask,
        scheduledDate,
        scheduledTime: nextTime,
        dayOrders: null,
        ...(scheduledDate !== null && foundTask.level === "DAY"
          ? { periodKey: scheduledDate }
          : {}),
      };

      if (scheduledDate === null) {
        // Moving from Calendar / Day Planner -> Unscheduled Inbox
        queryClient.setQueriesData<CalendarTaskDTO[]>(
          { queryKey: ["calendar", "tasks"] },
          (old) => old?.filter((t) => t.id !== id),
        );

        for (const [key] of snapshot.tasks) {
          if (key[0] === "tasks" && key[1] === "DAY") {
            queryClient.setQueryData<TaskDTO[]>(key, (old) => old?.filter((t) => t.id !== id));
          }
        }

        if (!updatedBase.completed) {
          queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) => {
            const without = (old ?? []).filter((t) => t.id !== id);
            return [updatedBase, ...without];
          });
        }
      } else {
        // Scheduling or rescheduling onto a date
        queryClient.setQueryData<TaskDTO[]>(["tasks", "unscheduled"], (old) =>
          old?.filter((t) => t.id !== id),
        );

        const calendarEntry: CalendarTaskDTO = {
          ...updatedBase,
          isCarriedForward:
            scheduledDate < today && !updatedBase.completed && !updatedBase.skippedAt,
          originalDate: scheduledDate,
        };

        queryClient.setQueriesData<CalendarTaskDTO[]>(
          { queryKey: ["calendar", "tasks"] },
          (old) => {
            if (!old) return [calendarEntry];
            const exists = old.some((t) => t.id === id);
            if (exists) {
              return old.map((t) => (t.id === id ? calendarEntry : t));
            }
            return [...old, calendarEntry];
          },
        );

        // Update any open Day Planner caches
        for (const [key] of snapshot.tasks) {
          if (key[0] === "tasks" && key[1] === "DAY" && typeof key[2] === "string") {
            const keyPeriod = key[2];
            const shouldAppearInPeriod =
              keyPeriod === scheduledDate ||
              (keyPeriod === today &&
                scheduledDate < today &&
                !updatedBase.completed &&
                !updatedBase.skippedAt);

            queryClient.setQueryData<TaskDTO[]>(key, (old) => {
              if (!old) return shouldAppearInPeriod ? [updatedBase] : old;
              const without = old.filter((t) => t.id !== id);
              return shouldAppearInPeriod ? [...without, updatedBase] : without;
            });
          }
        }
      }

      return snapshot;
    },
    onError: (_err, _vars, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", "unscheduled"] });
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export type ReorderTasksInput =
  | string[]
  | { orderedIds: string[]; date?: string };

export function useCalendarReorderTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["reorder-tasks"],
    mutationFn: (input: ReorderTasksInput) => {
      const payload = Array.isArray(input) ? { orderedIds: input } : input;
      return api.post<{ success: boolean }>("/api/tasks/reorder", payload);
    },
    onMutate: async (input) => {
      const orderedIds = Array.isArray(input) ? input : input.orderedIds;
      const date = Array.isArray(input) ? undefined : input.date;

      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));

      queryClient.setQueriesData<CalendarTaskDTO[]>(
        { queryKey: ["calendar", "tasks"] },
        (old) => {
          if (!old) return old;
          const updated = old.map((t) => {
            const nextOrder = orderMap.get(t.id);
            if (nextOrder === undefined) return t;
            if (date) {
              return {
                ...t,
                dayOrders: { ...(t.dayOrders ?? {}), [date]: nextOrder },
                ...(t.scheduledDate === date ? { order: nextOrder } : {}),
              };
            }
            return { ...t, order: nextOrder };
          });
          return date ? updated : [...updated].sort((a, b) => a.order - b.order);
        },
      );

      for (const [key] of snapshot.tasks) {
        if (key[0] === "tasks" && key[1] === "unscheduled") {
          if (!date) {
            queryClient.setQueryData<TaskDTO[]>(key, (old) => {
              if (!old) return old;
              return [...old]
                .map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t))
                .sort((a, b) => a.order - b.order);
            });
          }
        } else if (key[0] === "tasks" && key[1] === "DAY" && typeof key[2] === "string") {
          const periodKey = key[2];
          queryClient.setQueryData<TaskDTO[]>(key, (old) => {
            if (!old) return old;
            const updated = old.map((t) => {
              const nextOrder = orderMap.get(t.id);
              if (nextOrder === undefined) return t;
              if (date) {
                return {
                  ...t,
                  dayOrders: { ...(t.dayOrders ?? {}), [date]: nextOrder },
                  ...(t.scheduledDate === date ? { order: nextOrder } : {}),
                };
              }
              return { ...t, order: nextOrder };
            });
            return [...updated].sort((a, b) => compareTasksForDate(a, b, periodKey));
          });
        }
      }

      return snapshot;
    },
    onError: (_err, _vars, snapshot) => {
      restoreSnapshot(queryClient, snapshot);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ["reorder-tasks"] }) <= 1) {
        queryClient.invalidateQueries({ queryKey: ["tasks", "unscheduled"] });
        queryClient.invalidateQueries({ queryKey: ["calendar"] });
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }
    },
  });
}
