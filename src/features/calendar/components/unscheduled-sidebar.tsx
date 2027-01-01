"use client";

import {
  CalendarPlus,
  Check,
  Clock,
  GripVertical,
  Inbox,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { useResizableWidth } from "@/hooks/use-resizable-width";
import { computeContainerReorderDrop, computeReorderedIds, formatDuration } from "@/features/calendar/utils";
import {
  useCalendarDeleteTask,
  useCalendarReorderTasks,
  useCalendarUpdateTask,
  useCreateUnscheduledTask,
  useScheduleTask,
  useUnscheduledTasks,
} from "@/features/calendar/hooks/use-calendar-tasks";
import type { TaskDTO } from "@/features/tasks/hooks/use-planner-tasks";

interface UnscheduledSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskClick: (task: TaskDTO) => void;
}

export function UnscheduledSidebar({
  isOpen,
  onClose,
  onTaskClick,
}: UnscheduledSidebarProps) {
  const [newTitle, setNewTitle] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: "before" | "after";
  } | null>(null);
  const today = localDateKey();

  const { width, isResizing, handlePointerDown, resetWidth } = useResizableWidth({
    storageKey: "logbook:unscheduled-sidebar-width",
    defaultWidth: 320,
    minWidth: 240,
    maxWidth: 520,
    side: "left",
  });

  const { data: tasks, isLoading } = useUnscheduledTasks();
  const filteredTasks = useMemo(() => {
    const list = tasks ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((t) => t.title.toLowerCase().includes(q));
  }, [tasks, searchQuery]);
  const createTask = useCreateUnscheduledTask();
  const scheduleTask = useScheduleTask();
  const reorderTasks = useCalendarReorderTasks();
  const updateTask = useCalendarUpdateTask();
  const deleteTask = useCalendarDeleteTask();
  const { containerRef, handleDragOver: handleScrollDragOver, stopAutoScroll } =
    useDragAutoScroll<HTMLDivElement>();

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    handleScrollDragOver(e);
    if (!draggingId && !isDragOver) {
      setIsDragOver(true);
    }
  }

  function handleDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
      setDropTarget(null);
      stopAutoScroll();
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    setDropTarget(null);
    stopAutoScroll();
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;

    const currentIds = (tasks ?? []).map((t) => t.id);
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

    scheduleTask.mutate({ id: taskId, scheduledDate: null, scheduledTime: null });
  }

  function handleItemDrop(
    draggedId: string,
    targetId: string,
    position: "before" | "after",
  ) {
    setDropTarget(null);
    setIsDragOver(false);

    const currentIds = (tasks ?? []).map((t) => t.id);
    const reordered = computeReorderedIds(currentIds, draggedId, targetId, position);
    if (reordered) {
      reorderTasks.mutate(reordered);
      return;
    }

    if (!currentIds.includes(draggedId)) {
      scheduleTask.mutate({ id: draggedId, scheduledDate: null, scheduledTime: null });
    }
  }

  function handleAdd(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setNewTitle("");
    createTask.mutate({ title: trimmed });
  }

  function handleScheduleToday(task: TaskDTO, e: React.MouseEvent) {
    e.stopPropagation();
    scheduleTask.mutate({ id: task.id, scheduledDate: today });
  }

  function handleToggleComplete(task: TaskDTO, e: React.MouseEvent) {
    e.stopPropagation();
    updateTask.mutate({ id: task.id, completed: !task.completed });
  }

  function handleDelete(task: TaskDTO, e: React.MouseEvent) {
    e.stopPropagation();
    deleteTask.mutate(task.id);
  }

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Unscheduled tasks holding area"
      style={{ width }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative flex shrink-0 flex-col border-l border-border bg-card",
        "h-full max-w-[85vw] overflow-hidden sm:max-w-[70vw]",
        !isResizing && "transition-[width] duration-150",
        isDragOver && "ring-2 ring-primary ring-inset bg-accent/20",
      )}
    >
      {/* ── Left-edge Drag Resize Handle ───────────────────────────── */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize unscheduled sidebar"
        title="Drag to adjust width (double-click to reset)"
        onPointerDown={handlePointerDown}
        onDoubleClick={resetWidth}
        className={cn(
          "group/resize absolute inset-y-0 left-0 z-20 flex w-2 cursor-col-resize items-center justify-center transition-colors",
          "hover:bg-primary/20 active:bg-primary/35",
          isResizing && "bg-primary/35",
        )}
      >
        <div
          className={cn(
            "h-8 w-0.5 rounded-full bg-border transition-colors group-hover/resize:bg-primary",
            isResizing && "bg-primary",
          )}
        />
      </div>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Inbox className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-tight">Unscheduled</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {tasks?.length ?? 0}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close unscheduled tasks sidebar"
          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Quick Add & Filter Input ──────────────────────────────── */}
      <div className="space-y-2 border-b border-border/60 p-3">
        <form onSubmit={handleAdd} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add task to inbox..."
            className="h-8 flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
        {(tasks?.length ?? 0) > 0 && (
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter unscheduled tasks..."
              className="h-7 w-full rounded-md border border-input/70 bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear inbox filter"
                onClick={() => setSearchQuery("")}
                className="absolute right-1.5 flex h-4 w-4 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Tasks List ─────────────────────────────────────────────── */}
      <div ref={containerRef} className="relative flex-1 overflow-y-auto overscroll-y-contain p-3 space-y-2">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-xs text-muted-foreground">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
            Loading inbox...
          </div>
        ) : filteredTasks.length > 0 ? (
          filteredTasks.map((task) => {
            const dropPos = dropTarget?.id === task.id ? dropTarget.position : null;
            return (
              <div
                key={task.id}
                role="button"
                tabIndex={0}
                data-reorder-id={task.id}
                draggable
                onDragStart={(e) => {
                  setDraggingId(task.id);
                  e.dataTransfer.setData("text/plain", task.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropTarget(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                  if (dropTarget?.id !== task.id || dropTarget.position !== pos) {
                    setDropTarget({ id: task.id, position: pos });
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    if (dropTarget?.id === task.id) setDropTarget(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                  const draggedId = e.dataTransfer.getData("text/plain");
                  if (draggedId) {
                    handleItemDrop(draggedId, task.id, pos);
                  } else {
                    setDropTarget(null);
                  }
                }}
                onClick={() => onTaskClick(task)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTaskClick(task)}
                className={cn(
                  "group relative flex items-start gap-2 rounded-lg border border-border/70 bg-background p-2.5 text-[13.5px] transition-colors",
                  "cursor-grab active:cursor-grabbing hover:border-border hover:bg-accent/40",
                  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                  draggingId === task.id && "opacity-45",
                  dropPos === "before" &&
                    "before:pointer-events-none before:absolute before:inset-x-1 before:-top-1 before:h-0.5 before:rounded-full before:bg-primary",
                  dropPos === "after" &&
                    "after:pointer-events-none after:absolute after:inset-x-1 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-primary",
                )}
              >
                {/* Drag Handle */}
                <GripVertical className="mt-[3px] h-3.5 w-3.5 shrink-0 text-muted-foreground/45 transition-colors group-hover:text-muted-foreground" />

                {/* Complete button */}
                <button
                  type="button"
                  aria-label="Mark task done"
                  onClick={(e) => handleToggleComplete(task, e)}
                  className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 transition-colors hover:border-primary/70"
                >
                  {task.completed && <Check className="h-2.5 w-2.5 text-primary" strokeWidth={3} />}
                </button>

                {/* Title & Metadata */}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground leading-snug whitespace-normal break-words">
                    {task.title}
                  </p>
                  {task.estimatedMinutes ? (
                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{formatDuration(task.estimatedMinutes)}</span>
                    </div>
                  ) : null}
                </div>

                {/* Floating Quick Actions */}
                <div className="absolute right-1.5 top-1.5 hidden items-center gap-1 rounded-md border border-border bg-card px-1 py-0.5 shadow-xs group-hover:flex group-focus-within:flex">
                  <button
                    type="button"
                    title="Schedule for Today"
                    onClick={(e) => handleScheduleToday(task, e)}
                    className="flex h-5 items-center gap-1 rounded bg-primary/10 px-1.5 text-[11px] font-medium text-primary hover:bg-primary/20"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    Today
                  </button>
                  <button
                    type="button"
                    title="Delete task"
                    onClick={(e) => handleDelete(task, e)}
                    className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-muted/50">
              <Inbox className="h-5 w-5 text-muted-foreground/50" />
            </div>
            <p className="font-medium text-foreground">
              {searchQuery.trim() ? "No matching tasks" : "No unscheduled tasks"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {searchQuery.trim()
                ? "Try clearing or changing your filter query."
                : "Add tasks here to hold them without assigning a date."}
            </p>
          </div>
        )}

        {/* Non-shifting Drop Overlay */}
        {isDragOver ? (
          <div className="pointer-events-none sticky bottom-0 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/70 bg-background px-3 py-3 text-xs font-semibold text-primary shadow-sm">
            <Inbox className="h-4 w-4 shrink-0" />
            <span>Drop to unschedule task</span>
          </div>
        ) : null}
      </div>

      {/* ── Footer / Drag Tip ──────────────────────────────────────── */}
      <div className="border-t border-border/60 bg-muted/20 px-3.5 py-2.5 text-xs text-muted-foreground leading-relaxed">
        <span className="font-medium text-foreground">Tip:</span> Drag items to reorder, resize from the left border, or drag tasks onto your calendar.
      </div>
    </aside>
  );
}
