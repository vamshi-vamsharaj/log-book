"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { localDateKey, type PlanningLevel } from "@/lib/period";
import { compareTasksForDate, type DayOrderMap } from "@/lib/task-order";
import { useUndo } from "@/contexts/undo-context";
import type { RichTextDoc } from "@/lib/description";

export interface SubtaskDTO {
  id: string;
  title: string;
  completed: boolean;
  order: number;
}

export interface TaskDTO {
  id: string;
  userId: string;
  level: PlanningLevel;
  periodKey: string;
  order: number;
  dayOrders?: DayOrderMap | null;
  title: string;
  description: RichTextDoc | null;
  completed: boolean;
  completedAt: string | null;
  estimatedMinutes: number | null;
  scheduledDate: string | null;
  scheduledTime: string | null;
  remindAt: string | null;
  sourceTaskId: string | null;
  sourceLinkType: "IMPORTED" | "BROKEN_DOWN" | null;
  skippedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  subtasks: SubtaskDTO[];
}

export interface RecommendationGroup {
  level: PlanningLevel;
  tasks: TaskDTO[];
}

const keys = {
  period: (level: PlanningLevel, periodKey: string) => ["tasks", level, periodKey] as const,
  recommendations: (level: PlanningLevel, periodKey: string) =>
    ["recommendations", level, periodKey] as const,
};

export function usePeriodTasks(
  level: PlanningLevel,
  periodKey: string,
  initialData?: TaskDTO[],
) {
  return useQuery({
    queryKey: keys.period(level, periodKey),
    queryFn: () => api.get<TaskDTO[]>(`/api/tasks?level=${level}&periodKey=${periodKey}`),
    initialData,
  });
}

export function useRecommendations(level: PlanningLevel, periodKey: string) {
  return useQuery({
    queryKey: keys.recommendations(level, periodKey),
    queryFn: () =>
      api.get<RecommendationGroup[]>(`/api/recommendations?level=${level}&periodKey=${periodKey}`),
    enabled: level !== "YEAR",
  });
}

function useInvalidatePeriod() {
  const queryClient = useQueryClient();
  return (level: PlanningLevel, periodKey: string) => {
    queryClient.invalidateQueries({ queryKey: keys.period(level, periodKey) });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["calendar"] });
  };
}

export function useCreateTask(level: PlanningLevel, periodKey: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePeriod();
  return useMutation({
    mutationKey: ["create-task"],
    mutationFn: (title: string) =>
      api.post<TaskDTO>("/api/tasks", {
        title,
        level,
        periodKey,
        ...(level === "DAY" ? { scheduledDate: periodKey } : {}),
      }),
    onMutate: async (title) => {
      const periodQueryKey = keys.period(level, periodKey);
      await queryClient.cancelQueries({ queryKey: periodQueryKey });
      const nowMs = Date.now();
      const tempId = `temp-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date(nowMs).toISOString();

      const optimistic: TaskDTO = {
        id: tempId,
        userId: "",
        level,
        periodKey,
        order: nowMs,
        title,
        description: null,
        completed: false,
        completedAt: null,
        estimatedMinutes: null,
        scheduledDate: level === "DAY" ? periodKey : null,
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

      queryClient.setQueryData<TaskDTO[]>(periodQueryKey, (old) =>
        old ? [...old, optimistic] : [optimistic],
      );

      return { tempId };
    },
    onSuccess: (created, _title, context) => {
      if (!context?.tempId) return;
      queryClient.setQueryData<TaskDTO[]>(keys.period(level, periodKey), (old) =>
        old?.map((t) => (t.id === context.tempId ? created : t)),
      );
    },
    onError: (_err, _title, context) => {
      if (context?.tempId) {
        queryClient.setQueryData<TaskDTO[]>(keys.period(level, periodKey), (old) =>
          old?.filter((t) => t.id !== context.tempId),
        );
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ["create-task"] }) <= 1) {
        invalidate(level, periodKey);
      }
    },
  });
}

export function useUpdateTask(level: PlanningLevel, periodKey: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePeriod();
  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: {
      id: string;
      title?: string;
      completed?: boolean;
      description?: RichTextDoc | null;
      estimatedMinutes?: number | null;
      scheduledDate?: string | null;
      scheduledTime?: string | null;
      remindAt?: string | null;
    }) => api.patch<TaskDTO>(`/api/tasks/${id}`, patch),
    onMutate: async ({ id, ...patch }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
      ]);
      const previousTasks = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["tasks"] });
      const previousCalendar = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] });

      const today = localDateKey();
      const applyPatch = (task: TaskDTO): TaskDTO => {
        if (task.id !== id) return task;
        const nextScheduledDate =
          patch.scheduledDate !== undefined ? patch.scheduledDate : task.scheduledDate;

        return {
          ...task,
          ...patch,
          scheduledDate: nextScheduledDate,
          ...(task.level === "DAY" && nextScheduledDate ? { periodKey: nextScheduledDate } : {}),
          ...(patch.completed !== undefined
            ? { completedAt: patch.completed ? new Date().toISOString() : null }
            : {}),
        };
      };

      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["tasks"] }, (old) => old?.map(applyPatch));
      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] }, (old) =>
        old?.map((task) => {
          const next = applyPatch(task);
          if (task.id !== id) return next;
          return {
            ...next,
            isCarriedForward:
              next.scheduledDate !== null &&
              next.scheduledDate < today &&
              !next.completed &&
              !next.skippedAt,
            originalDate: next.scheduledDate ?? "",
          };
        }),
      );

      return { previousTasks, previousCalendar };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTasks) {
        for (const [key, data] of context.previousTasks) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.previousCalendar) {
        for (const [key, data] of context.previousCalendar) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => invalidate(level, periodKey),
  });
}

export function useDeleteTask(level: PlanningLevel, periodKey: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePeriod();
  const { registerUndo } = useUndo();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/tasks/${id}`),
    onMutate: async (id) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
      ]);
      const previousTasks = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["tasks"] });
      const previousCalendar = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] });

      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["tasks"] }, (old) =>
        old?.filter((task) => task.id !== id),
      );
      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] }, (old) =>
        old?.filter((task) => task.id !== id),
      );

      return { previousTasks, previousCalendar };
    },
    onError: (_err, _id, context) => {
      if (context?.previousTasks) {
        for (const [key, data] of context.previousTasks) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.previousCalendar) {
        for (const [key, data] of context.previousCalendar) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSuccess: (_data, id) => {
      registerUndo({
        id,
        message: "Task deleted",
        undo: async () => {
          await api.post(`/api/tasks/${id}/restore`);
          invalidate(level, periodKey);
        },
      });
    },
    onSettled: () => invalidate(level, periodKey),
  });
}

export function useMoveTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      level,
      periodKey,
    }: {
      id: string;
      level: PlanningLevel;
      periodKey: string;
    }) => api.post<TaskDTO>(`/api/tasks/${id}/move`, { level, periodKey }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });
}

export function useImportTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sourceTaskId,
      level,
      periodKey,
    }: {
      sourceTaskId: string;
      level: PlanningLevel;
      periodKey: string;
    }) => api.post<TaskDTO>("/api/tasks/import", { sourceTaskId, level, periodKey }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });
}

export function useBreakDownTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      items,
    }: {
      id: string;
      items: Array<{ title: string; level: PlanningLevel; periodKey: string; scheduledDate?: string | null }>;
    }) => api.post<TaskDTO[]>(`/api/tasks/${id}/break-down`, { items }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });
}

export function useCreateSubtask(level: PlanningLevel, periodKey: string) {
  const invalidate = useInvalidatePeriod();
  return useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      api.post<SubtaskDTO>(`/api/tasks/${taskId}/subtasks`, { title }),
    onSuccess: () => invalidate(level, periodKey),
  });
}

export function useUpdateSubtask(level: PlanningLevel, periodKey: string) {
  const invalidate = useInvalidatePeriod();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; title?: string; completed?: boolean }) =>
      api.patch<SubtaskDTO>(`/api/subtasks/${id}`, patch),
    onSuccess: () => invalidate(level, periodKey),
  });
}

export function useDeleteSubtask(level: PlanningLevel, periodKey: string) {
  const invalidate = useInvalidatePeriod();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/subtasks/${id}`),
    onSuccess: () => invalidate(level, periodKey),
  });
}

export function useSkipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: string | { id: string; date?: string }) => {
      const id = typeof input === "string" ? input : input.id;
      const date = typeof input === "string" ? localDateKey() : (input.date ?? localDateKey());
      return api.post<TaskDTO>(`/api/tasks/${id}/skip`, { date });
    },
    onMutate: async (input) => {
      const id = typeof input === "string" ? input : input.id;
      const date = typeof input === "string" ? localDateKey() : (input.date ?? localDateKey());
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
      ]);
      const previousTasks = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["tasks"] });
      const previousCalendar = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] });
      const skippedAt = `${date}T12:00:00.000Z`;

      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["tasks"] }, (old) =>
        old?.map((task) => (task.id === id ? { ...task, skippedAt } : task)),
      );
      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] }, (old) =>
        old?.map((task) => (task.id === id ? { ...task, skippedAt } : task)),
      );

      return { previousTasks, previousCalendar };
    },
    onError: (_err, _id, context) => {
      if (context?.previousTasks) {
        for (const [key, data] of context.previousTasks) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.previousCalendar) {
        for (const [key, data] of context.previousCalendar) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
}

export function useUnskipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<TaskDTO>(`/api/tasks/${id}/unskip`),
    onMutate: async (id) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
      ]);
      const previousTasks = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["tasks"] });
      const previousCalendar = queryClient.getQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] });

      const today = localDateKey();
      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["tasks"] }, (old) =>
        old?.map((task) => (task.id === id ? { ...task, skippedAt: null } : task)),
      );
      queryClient.setQueriesData<(TaskDTO & { isCarriedForward?: boolean })[]>(
        { queryKey: ["calendar", "tasks"] },
        (old) =>
          old?.map((task) =>
            task.id === id
              ? {
                  ...task,
                  skippedAt: null,
                  isCarriedForward:
                    task.scheduledDate !== null && task.scheduledDate < today && !task.completed,
                }
              : task,
          ),
      );

      return { previousTasks, previousCalendar };
    },
    onError: (_err, _id, context) => {
      if (context?.previousTasks) {
        for (const [key, data] of context.previousTasks) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.previousCalendar) {
        for (const [key, data] of context.previousCalendar) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
}

export function useReorderTasks(level: PlanningLevel, periodKey: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePeriod();
  const effectiveDate = level === "DAY" ? periodKey : undefined;

  return useMutation({
    mutationKey: ["reorder-tasks"],
    mutationFn: (orderedIds: string[]) =>
      api.post<{ success: boolean }>("/api/tasks/reorder", {
        orderedIds,
        ...(effectiveDate ? { date: effectiveDate } : {}),
      }),
    onMutate: async (orderedIds) => {
      const periodQueryKey = keys.period(level, periodKey);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: periodQueryKey }),
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
      ]);
      const previous = queryClient.getQueryData<TaskDTO[]>(periodQueryKey);
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));

      const applyReorder = (list: TaskDTO[]) => {
        const updated = list.map((t) => {
          const nextOrder = orderMap.get(t.id);
          if (nextOrder === undefined) return t;
          if (effectiveDate) {
            return {
              ...t,
              dayOrders: { ...(t.dayOrders ?? {}), [effectiveDate]: nextOrder },
              ...(t.scheduledDate === effectiveDate ? { order: nextOrder } : {}),
            };
          }
          return { ...t, order: nextOrder };
        });
        return effectiveDate
          ? updated.sort((a, b) => compareTasksForDate(a, b, effectiveDate))
          : updated.sort((a, b) => a.order - b.order);
      };

      queryClient.setQueryData<TaskDTO[]>(periodQueryKey, (old) =>
        old ? applyReorder(old) : old,
      );

      queryClient.setQueriesData<TaskDTO[]>({ queryKey: ["calendar", "tasks"] }, (old) => {
        if (!old) return old;
        return old.map((t) => {
          const nextOrder = orderMap.get(t.id);
          if (nextOrder === undefined) return t;
          if (effectiveDate) {
            return {
              ...t,
              dayOrders: { ...(t.dayOrders ?? {}), [effectiveDate]: nextOrder },
              ...(t.scheduledDate === effectiveDate ? { order: nextOrder } : {}),
            };
          }
          return { ...t, order: nextOrder };
        });
      });

      return { previous };
    },
    onError: (_err, _ids, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(keys.period(level, periodKey), context.previous);
      }
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ["reorder-tasks"] }) <= 1) {
        invalidate(level, periodKey);
      }
    },
  });
}
