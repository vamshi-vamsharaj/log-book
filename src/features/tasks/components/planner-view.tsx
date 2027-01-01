"use client";

import { Inbox, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { compareTasksForDate } from "@/lib/task-order";
import { computeContainerReorderDrop, computeReorderedIds } from "@/features/calendar/utils";
import { BreakDownDialog } from "@/features/tasks/components/break-down-dialog";
import { MoveMenu } from "@/features/tasks/components/move-menu";
import { PeriodHeader } from "@/features/tasks/components/period-header";
import { TaskPeek } from "@/features/tasks/components/task-peek";
import { TaskRow } from "@/features/tasks/components/task-row";
import { UnscheduledSidebar } from "@/features/calendar/components/unscheduled-sidebar";
import {
  useScheduleTask,
  useUnscheduledTasks,
} from "@/features/calendar/hooks/use-calendar-tasks";
import {
  useCreateTask,
  useDeleteTask,
  usePeriodTasks,
  useReorderTasks,
  useUpdateTask,
  type TaskDTO,
} from "@/features/tasks/hooks/use-planner-tasks";
import { LEVEL_TO_SLUG, currentPeriodKey, localDateKey, type PlanningLevel } from "@/lib/period";

interface PlannerViewProps {
  level: PlanningLevel;
  periodKey: string;
  initialTasks?: TaskDTO[];
}

const LEVEL_COPY: Record<PlanningLevel, string> = {
  YEAR: "What do you want this year to add up to?",
  SIX_MONTH: "What matters over this stretch?",
  QUARTER: "What are you aiming to ship this quarter?",
  MONTH: "What's the focus for this month?",
  WEEK: "What are you committing to this week?",
  DAY: "What are you actually working on today?",
};

function RowSkeleton() {
  return (
    <div className="flex items-center gap-2.5 px-2.5 py-2">
      <div className="h-[18px] w-[18px] shrink-0 animate-pulse rounded-full bg-muted" />
      <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
    </div>
  );
}

export function PlannerView({ level, periodKey, initialTasks }: PlannerViewProps) {
  const router = useRouter();
  const today = localDateKey();
  const todayKey = currentPeriodKey(level, today);

  const { data: tasks, isLoading, isError } = usePeriodTasks(level, periodKey, initialTasks);
  const createTask = useCreateTask(level, periodKey);
  const updateTask = useUpdateTask(level, periodKey);
  const deleteTask = useDeleteTask(level, periodKey);
  const reorderTasks = useReorderTasks(level, periodKey);

  const { data: unscheduledTasks } = useUnscheduledTasks(level === "DAY");
  const scheduleTask = useScheduleTask();
  const unscheduledCount = unscheduledTasks?.length ?? 0;

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDragOver, setIsDragOver] = useState(false);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: "before" | "after";
  } | null>(null);
  const { containerRef, handleDragOver: handleScrollDragOver, stopAutoScroll } =
    useDragAutoScroll<HTMLDivElement>();

  const sortedTasks = useMemo(() => {
    const list = tasks ?? [];
    if (level !== "DAY") return list;
    return [...list].sort((a, b) => compareTasksForDate(a, b, periodKey));
  }, [tasks, level, periodKey]);

  useEffect(() => {
    const savedSidebar = window.localStorage.getItem("logbook:default-unscheduled-open");
    if (savedSidebar !== null) {
      setIsSidebarOpen(savedSidebar === "true");
    }
  }, []);

  const [quickAdd, setQuickAdd] = useState("");
  const [openTask, setOpenTask] = useState<TaskDTO | null>(null);
  const [breakDownTaskId, setBreakDownTaskId] = useState<string | null>(null);

  function navigate(nextPeriodKey: string) {
    router.push(`/planner/${LEVEL_TO_SLUG[level]}?period=${nextPeriodKey}`);
  }

  function handleQuickAdd() {
    const trimmed = quickAdd.trim();
    if (!trimmed) return;
    setQuickAdd("");
    createTask.mutate(trimmed);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    setDropTarget(null);
    stopAutoScroll();
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;

    const currentIds = sortedTasks.map((t) => t.id);
    if (currentIds.includes(taskId)) {
      const reordered = computeContainerReorderDrop(
        e.currentTarget,
        e.clientY,
        currentIds,
        taskId,
      );
      if (reordered) {
        reorderTasks.mutate(reordered);
      }
      return;
    }

    if (level === "DAY") {
      scheduleTask.mutate({ id: taskId, scheduledDate: periodKey });
    }
  }

  function handleRowDrop(
    draggedId: string,
    targetId: string,
    position: "before" | "after",
  ) {
    setDropTarget(null);
    setIsDragOver(false);
    stopAutoScroll();

    const currentIds = sortedTasks.map((t) => t.id);
    const reordered = computeReorderedIds(currentIds, draggedId, targetId, position);
    if (reordered) {
      reorderTasks.mutate(reordered);
      return;
    }

    if (level === "DAY" && !currentIds.includes(draggedId)) {
      scheduleTask.mutate({ id: draggedId, scheduledDate: periodKey });
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* ── Main Planner Column ────────────────────────────────────── */}
      <div
        ref={containerRef}
        onDragOver={handleScrollDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            stopAutoScroll();
          }
        }}
        onDrop={stopAutoScroll}
        className="flex-1 overflow-y-auto overscroll-y-contain min-w-0"
      >
        <div
          onDragOver={
            level === "DAY"
              ? (e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (!isDragOver) setIsDragOver(true);
                }
              : undefined
          }
          onDragLeave={
            level === "DAY"
              ? (e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDragOver(false);
                    setDropTarget(null);
                  }
                }
              : undefined
          }
          onDrop={level === "DAY" ? handleDrop : undefined}
          className={cn(
            "mx-auto w-full max-w-2xl space-y-5 px-4 py-8 transition-colors",
            isDragOver && "ring-2 ring-primary/40 ring-inset rounded-2xl bg-accent/5",
          )}
        >
          <PeriodHeader
            level={level}
            periodKey={periodKey}
            todayKey={todayKey}
            onNavigate={navigate}
            actions={
              level === "DAY" ? (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen((prev) => !prev)}
                  className={cn(
                    "ml-1 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    isSidebarOpen
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                  title={isSidebarOpen ? "Hide unscheduled tasks" : "Show unscheduled tasks"}
                >
                  <Inbox className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Unscheduled</span>
                  {unscheduledCount > 0 ? (
                    <span className="rounded-full bg-primary/20 px-1.5 py-px text-[11px] font-semibold text-primary">
                      {unscheduledCount}
                    </span>
                  ) : null}
                </button>
              ) : null
            }
          />
          <p className="-mt-2 text-sm text-muted-foreground">{LEVEL_COPY[level]}</p>

          <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-border/70 px-2.5 py-2 transition-colors focus-within:border-primary/50 focus-within:bg-accent/20">
            <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              value={quickAdd}
              onChange={(e) => setQuickAdd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleQuickAdd();
                }
              }}
              placeholder="Add a task — just the title is enough"
              className="h-7 border-none bg-transparent px-0 text-[15px] shadow-none focus-visible:ring-0"
            />
          </div>
          {createTask.isError ? (
            <p className="text-xs font-medium text-destructive">{createTask.error.message}</p>
          ) : null}

          {isLoading ? (
            <div className="space-y-1">
              <RowSkeleton />
              <RowSkeleton />
              <RowSkeleton />
            </div>
          ) : null}

          {isError ? (
            <p className="rounded-lg border border-dashed border-destructive/40 p-6 text-center text-sm text-destructive">
              Couldn&apos;t load this planner. Try refreshing.
            </p>
          ) : null}

          {!isLoading && !isError && sortedTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/60 p-10 text-center">
              <p className="text-sm text-muted-foreground">Nothing here yet. Add your first task above.</p>
            </div>
          ) : null}

          {sortedTasks.length > 0 ? (
            <div className="space-y-0.5">
              {sortedTasks.map((task) => (
                <TaskRowWithActions
                  key={task.id}
                  task={task}
                  level={level}
                  dropPosition={dropTarget?.id === task.id ? dropTarget.position : null}
                  onRowDragOver={(pos) => {
                    if (dropTarget?.id !== task.id || dropTarget.position !== pos) {
                      setDropTarget({ id: task.id, position: pos });
                    }
                  }}
                  onRowDragLeave={() => {
                    if (dropTarget?.id === task.id) setDropTarget(null);
                  }}
                  onRowDrop={(draggedId, pos) => handleRowDrop(draggedId, task.id, pos)}
                  onToggleComplete={(id, completed) => updateTask.mutate({ id, completed })}
                  onTitleCommit={(id, title) => updateTask.mutate({ id, title })}
                  onOpen={setOpenTask}
                  onBreakDown={() => setBreakDownTaskId(task.id)}
                  onDelete={() => deleteTask.mutate(task.id)}
                />
              ))}
            </div>
          ) : null}

          <TaskPeek
            task={openTask}
            level={openTask?.level ?? level}
            periodKey={openTask?.periodKey ?? periodKey}
            onClose={() => setOpenTask(null)}
          />
          <BreakDownDialog
            taskId={breakDownTaskId}
            defaultLevel="DAY"
            onClose={() => setBreakDownTaskId(null)}
          />
        </div>
      </div>

      {/* ── Unscheduled Tasks Right Sidebar (Present on Today Planner) ── */}
      {level === "DAY" && (
        <UnscheduledSidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          onTaskClick={(task) => setOpenTask(task)}
        />
      )}
    </div>
  );
}

/** Wraps TaskRow + MoveMenu with drag-and-drop reorder indicators. */
function TaskRowWithActions({
  task,
  level,
  dropPosition,
  onRowDragOver,
  onRowDragLeave,
  onRowDrop,
  onToggleComplete,
  onTitleCommit,
  onOpen,
  onBreakDown,
  onDelete,
}: {
  task: TaskDTO;
  level: PlanningLevel;
  dropPosition: "before" | "after" | null;
  onRowDragOver: (position: "before" | "after") => void;
  onRowDragLeave: () => void;
  onRowDrop: (draggedId: string, position: "before" | "after") => void;
  onToggleComplete: (id: string, completed: boolean) => void;
  onTitleCommit: (id: string, title: string) => void;
  onOpen: (task: TaskDTO) => void;
  onBreakDown: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      data-reorder-id={task.id}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        const rect = e.currentTarget.getBoundingClientRect();
        const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
        onRowDragOver(pos);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          onRowDragLeave();
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const draggedId = e.dataTransfer.getData("text/plain");
        const rect = e.currentTarget.getBoundingClientRect();
        const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
        if (draggedId) {
          onRowDrop(draggedId, pos);
        } else {
          onRowDragLeave();
        }
      }}
      className={cn(
        "group/row relative flex items-center rounded-lg",
        dropPosition === "before" && "before:absolute before:inset-x-2 before:top-0 before:h-0.5 before:rounded-full before:bg-primary",
        dropPosition === "after" && "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary",
      )}
    >
      <div className="min-w-0 flex-1">
        <TaskRow task={task} onToggleComplete={onToggleComplete} onTitleCommit={onTitleCommit} onOpen={onOpen} />
      </div>
      <MoveMenu taskId={task.id} currentLevel={level} onBreakDown={onBreakDown} onDelete={onDelete} />
    </div>
  );
}
