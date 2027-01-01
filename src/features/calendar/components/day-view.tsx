"use client";

import { Clock, Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import {
  computeContainerReorderDrop,
  computeReorderedIds,
  getSkipDateKey,
  getTasksForDay,
  isTaskCompletedOnDate,
  formatTime,
  parseDateParts,
  FULL_WEEKDAY_LABELS,
  MONTH_NAMES,
} from "@/features/calendar/utils";
import { weekdayIndex } from "@/lib/period";
import { CalendarTaskChip } from "@/features/calendar/components/calendar-task-chip";
import type { CalendarTaskDTO } from "@/features/calendar/hooks/use-calendar-tasks";

interface DayViewProps {
  dateKey: string;
  tasks: CalendarTaskDTO[];
  onTaskClick: (task: CalendarTaskDTO) => void;
  onAddTask: (dateKey: string) => void;
  onDropTask?: (taskId: string, targetDateKey: string) => void;
  onReorderTasks?: (orderedIds: string[], dateKey: string) => void;
}

export function DayView({ dateKey, tasks, onTaskClick, onAddTask, onDropTask, onReorderTasks }: DayViewProps) {
  const today = localDateKey();
  const isToday = dateKey === today;
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const { containerRef, handleDragOver: handleScrollDragOver, stopAutoScroll } =
    useDragAutoScroll<HTMLDivElement>();
  const { year, month, day } = parseDateParts(dateKey);
  const dow = weekdayIndex(dateKey);

  const dayTasks = getTasksForDay(tasks, dateKey, today);
  const scheduled = dayTasks.filter((t) => t.scheduledTime);
  const unscheduled = dayTasks.filter((t) => !t.scheduledTime);

  const isPast = dateKey < today;
  const isSkippedOnDate = (t: CalendarTaskDTO) => {
    const skipDate = getSkipDateKey(t);
    return Boolean(skipDate) && dateKey >= skipDate!;
  };
  const carryForward = dayTasks.filter(
    (t) => Boolean(t.scheduledDate) && t.scheduledDate! < dateKey && !isTaskCompletedOnDate(t, dateKey) && !isSkippedOnDate(t),
  );
  const uncompletedPast = isPast
    ? dayTasks.filter((t) => t.scheduledDate === dateKey && !isTaskCompletedOnDate(t, dateKey) && !isSkippedOnDate(t))
    : [];
  const completedCount = dayTasks.filter((t) => isTaskCompletedOnDate(t, dateKey)).length;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Day header */}
      <div className={cn(
        "px-6 py-4 border-b border-border",
        isToday && "bg-primary/5",
      )}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {FULL_WEEKDAY_LABELS[dow]}
            </p>
            <h2 className="text-3xl font-bold tracking-tight">
              <span className={cn(isToday && "text-primary")}>{day}</span>
              <span className="ml-2 text-xl font-normal text-muted-foreground">
                {MONTH_NAMES[month - 1]} {year}
              </span>
            </h2>
            {isToday && (
              <p className="mt-0.5 text-xs font-medium text-primary">Today</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onAddTask(dateKey)}
            className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add task
          </button>
        </div>

        {/* Summary pills */}
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
            {dayTasks.length} task{dayTasks.length !== 1 ? "s" : ""}
          </span>
          {uncompletedPast.length > 0 ? (
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs text-rose-700 dark:bg-rose-900/40 dark:text-rose-400">
              {uncompletedPast.length} not completed
            </span>
          ) : null}
          {carryForward.length > 0 ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
              {carryForward.length} carried over
            </span>
          ) : null}
          {completedCount > 0 ? (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs text-green-700 dark:bg-green-900/40 dark:text-green-400">
              {completedCount} completed
            </span>
          ) : null}
        </div>
      </div>

      <div
        ref={containerRef}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (!isDraggingOver) setIsDraggingOver(true);
          handleScrollDragOver(e);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDraggingOver(false);
            stopAutoScroll();
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          stopAutoScroll();
          const taskId = e.dataTransfer.getData("text/plain");
          if (!taskId) return;
          const scheduledIds = scheduled.map((t) => t.id);
          const unscheduledIds = unscheduled.map((t) => t.id);
          if (unscheduledIds.includes(taskId)) {
            const reordered = computeContainerReorderDrop(
              e.currentTarget,
              e.clientY,
              unscheduledIds,
              taskId,
            );
            if (reordered && onReorderTasks) {
              onReorderTasks([...scheduledIds, ...reordered], dateKey);
            }
            return;
          }
          if (scheduledIds.includes(taskId)) {
            const reordered = computeContainerReorderDrop(
              e.currentTarget,
              e.clientY,
              scheduledIds,
              taskId,
            );
            if (reordered && onReorderTasks) {
              onReorderTasks([...reordered, ...unscheduledIds], dateKey);
            }
            return;
          }
          if (onDropTask) {
            onDropTask(taskId, dateKey);
          }
        }}
        className={cn(
          "flex-1 overflow-y-auto overscroll-y-contain px-6 py-4 space-y-6 transition-colors",
          isDraggingOver && "ring-2 ring-primary ring-inset bg-primary/5",
        )}
      >
        {/* Timed tasks */}
        {scheduled.length > 0 ? (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Scheduled
            </h3>
            <div className="space-y-2">
              {scheduled.map((task) => (
                <div key={task.id} className="flex items-start gap-3">
                  <div className="w-14 shrink-0 pt-1 text-right text-xs font-medium text-muted-foreground">
                    {task.scheduledTime ? formatTime(task.scheduledTime) : null}
                  </div>
                  <div className="flex-1">
                    <CalendarTaskChip
                      task={task}
                      cellDate={dateKey}
                      onClick={onTaskClick}
                      onChipDrop={(draggedId, targetId, pos) => {
                        setIsDraggingOver(false);
                        stopAutoScroll();
                        const sIds = scheduled.map((t) => t.id);
                        const uIds = unscheduled.map((t) => t.id);
                        const reordered = computeReorderedIds(sIds, draggedId, targetId, pos);
                        if (reordered && onReorderTasks) {
                          onReorderTasks([...reordered, ...uIds], dateKey);
                        } else if (!dayTasks.some((t) => t.id === draggedId) && onDropTask) {
                          onDropTask(draggedId, dateKey);
                        }
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Unscheduled tasks */}
        {unscheduled.length > 0 ? (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Anytime
            </h3>
            <div className="space-y-1.5">
              {unscheduled.map((task) => (
                <CalendarTaskChip
                  key={task.id}
                  task={task}
                  cellDate={dateKey}
                  onClick={onTaskClick}
                  onChipDrop={(draggedId, targetId, pos) => {
                    setIsDraggingOver(false);
                    stopAutoScroll();
                    const sIds = scheduled.map((t) => t.id);
                    const uIds = unscheduled.map((t) => t.id);
                    const reordered = computeReorderedIds(uIds, draggedId, targetId, pos);
                    if (reordered && onReorderTasks) {
                      onReorderTasks([...sIds, ...reordered], dateKey);
                    } else if (!dayTasks.some((t) => t.id === draggedId) && onDropTask) {
                      onDropTask(draggedId, dateKey);
                    }
                  }}
                />
              ))}
            </div>
          </section>
        ) : null}

        {dayTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted/50">
              <Clock className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <p className="text-sm text-muted-foreground">Nothing scheduled for this day.</p>
            <button
              type="button"
              onClick={() => onAddTask(dateKey)}
              className="mt-3 text-sm font-medium text-primary hover:underline"
            >
              Add a task
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
