"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { localDateKey } from "@/lib/period";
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

      patchTaskInCaches(queryClient, id, (task) => ({
        ...task,
        ...patch,
        ...(patch.completed !== undefined
          ? { completedAt: patch.completed ? new Date().toISOString() : null }
          : {}),
      }));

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

export function useSkipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<TaskDTO>(`/api/tasks/${id}/skip`),
    onMutate: async (id) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["calendar"] }),
        queryClient.cancelQueries({ queryKey: ["tasks"] }),
      ]);
      const snapshot = snapshotCaches(queryClient);
      const now = new Date().toISOString();
      patchTaskInCaches(queryClient, id, (task) => ({ ...task, skippedAt: now }));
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useUnscheduledTasks() {
  return useQuery({
    queryKey: ["tasks", "unscheduled"],
    queryFn: () => api.get<TaskDTO[]>("/api/tasks/unscheduled"),
    staleTime: 30 * 1000,
  });
}

export function useCreateUnscheduledTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      title,
      estimatedMinutes,
    }: {
      title: string;
      estimatedMinutes?: number | null;
    }) => api.post<TaskDTO>("/api/tasks/unscheduled", { title, estimatedMinutes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", "unscheduled"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", "unscheduled"] });
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}
