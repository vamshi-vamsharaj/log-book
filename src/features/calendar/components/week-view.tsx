"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import {
  computeContainerReorderDrop,
  computeReorderedIds,
  getWeekDays,
  getTasksForDay,
  parseDateParts,
  SHORT_MONTH_NAMES,
  WEEKDAY_LABELS,
} from "@/features/calendar/utils";
import { CalendarTaskChip } from "@/features/calendar/components/calendar-task-chip";
import type { CalendarTaskDTO } from "@/features/calendar/hooks/use-calendar-tasks";

interface WeekViewProps {
  weekStartDate: string; // ISO date of Monday
  tasks: CalendarTaskDTO[];
  onTaskClick: (task: CalendarTaskDTO) => void;
  onDateClick: (dateKey: string) => void;
  onDropTask?: (taskId: string, targetDateKey: string) => void;
  onReorderTasks?: (orderedIds: string[], dateKey: string) => void;
}

export function WeekView({ weekStartDate, tasks, onTaskClick, onDateClick, onDropTask, onReorderTasks }: WeekViewProps) {
  const today = localDateKey();
  const days = useMemo(() => getWeekDays(weekStartDate), [weekStartDate]);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const { containerRef, handleDragOver: handleScrollDragOver, stopAutoScroll } =
    useDragAutoScroll<HTMLDivElement>();

  const tasksByDay = useMemo(() => {
    const map = new Map<string, CalendarTaskDTO[]>();
    for (const dateKey of days) {
      map.set(dateKey, getTasksForDay(tasks, dateKey, today));
    }
    return map;
  }, [days, tasks, today]);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      {/* Column headers */}
      <div className="grid grid-cols-7 border-b border-border">
        {days.map((dateKey, idx) => {
          const { day, month } = parseDateParts(dateKey);
          const isToday = dateKey === today;
          return (
            <div
              key={dateKey}
              className="flex flex-col items-center py-3 border-r border-border last:border-r-0 gap-1"
            >
              <span
                className={cn(
                  "text-xs font-medium uppercase tracking-wide",
                  isToday ? "text-primary" : "text-muted-foreground",
                )}
              >
                {WEEKDAY_LABELS[idx]}
              </span>
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition-colors",
                  isToday
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-accent/60 cursor-pointer",
                )}
                onClick={() => onDateClick(dateKey)}
              >
                {day}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {SHORT_MONTH_NAMES[month - 1]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Task columns */}
      <div
        ref={containerRef}
        onDragOver={handleScrollDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            stopAutoScroll();
          }
        }}
        onDrop={stopAutoScroll}
        className="grid grid-cols-7 flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
      >
        {days.map((dateKey) => {
          const isToday = dateKey === today;
          const isDraggingOver = dragOverDate === dateKey;
          const dayTasks = tasksByDay.get(dateKey) ?? [];

          return (
            <div
              key={dateKey}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverDate !== dateKey) setDragOverDate(dateKey);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (dragOverDate === dateKey) setDragOverDate(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverDate(null);
                stopAutoScroll();
                const taskId = e.dataTransfer.getData("text/plain");
                if (!taskId) return;
                const currentIds = dayTasks.map((t) => t.id);
                if (currentIds.includes(taskId)) {
                  const reordered = computeContainerReorderDrop(
                    e.currentTarget,
                    e.clientY,
                    currentIds,
                    taskId,
                  );
                  if (reordered && onReorderTasks) {
                    onReorderTasks(reordered, dateKey);
                  }
                  return;
                }
                if (onDropTask) {
                  onDropTask(taskId, dateKey);
                }
              }}
              className={cn(
                "group/col min-w-0 border-r border-border last:border-r-0 p-2 cursor-pointer transition-colors min-h-[300px]",
                isToday ? "bg-primary/5" : "hover:bg-accent/20",
                isDraggingOver && "ring-2 ring-primary ring-inset bg-primary/10",
              )}
              onClick={() => onDateClick(dateKey)}
            >
              <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                {dayTasks.length === 0 ? (
                  <button
                    type="button"
                    aria-label={`Add task on ${dateKey}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDateClick(dateKey);
                    }}
                    className="w-full flex items-center justify-center gap-1 py-3 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors opacity-0 group-hover/col:opacity-100"
                  >
                    <Plus className="h-3 w-3" />
                    Add task
                  </button>
                ) : null}
                {dayTasks.map((task) => (
                  <CalendarTaskChip
                    key={task.id}
                    task={task}
                    cellDate={dateKey}
                    onClick={onTaskClick}
                    onChipDrop={(draggedId, targetId, pos) => {
                      setDragOverDate(null);
                      stopAutoScroll();
                      const ids = dayTasks.map((t) => t.id);
                      const reordered = computeReorderedIds(ids, draggedId, targetId, pos);
                      if (reordered && onReorderTasks) {
                        onReorderTasks(reordered, dateKey);
                      } else if (!ids.includes(draggedId) && onDropTask) {
                        onDropTask(draggedId, dateKey);
                      }
                    }}
                  />
                ))}
                {dayTasks.length > 0 ? (
                  <button
                    type="button"
                    aria-label={`Add task on ${dateKey}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDateClick(dateKey);
                    }}
                    className="w-full flex items-center justify-center gap-1 py-1 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors opacity-0 group-hover/col:opacity-100"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
