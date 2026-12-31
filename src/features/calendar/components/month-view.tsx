"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import {
  computeContainerReorderDrop,
  computeReorderedIds,
  getMonthGrid,
  getTasksForDay,
  parseDateParts,
  WEEKDAY_LABELS,
} from "@/features/calendar/utils";
import { CalendarTaskChip } from "@/features/calendar/components/calendar-task-chip";
import type { CalendarTaskDTO } from "@/features/calendar/hooks/use-calendar-tasks";

interface MonthViewProps {
  year: number;
  month: number; // 1-indexed
  tasks: CalendarTaskDTO[];
  onTaskClick: (task: CalendarTaskDTO) => void;
  onDateClick: (dateKey: string) => void;
  onAddTask?: (dateKey: string) => void;
  onDropTask?: (taskId: string, targetDateKey: string) => void;
  onReorderTasks?: (orderedIds: string[], dateKey: string) => void;
}

export function MonthView({
  year,
  month,
  tasks,
  onTaskClick,
  onDateClick,
  onAddTask,
  onDropTask,
  onReorderTasks,
}: MonthViewProps) {
  const today = localDateKey();
  const dates = useMemo(() => getMonthGrid(year, month), [year, month]);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const { containerRef, handleDragOver: handleScrollDragOver, stopAutoScroll } =
    useDragAutoScroll<HTMLDivElement>();

  const weeks = useMemo(() => {
    const rows: string[][] = [];
    for (let i = 0; i < dates.length; i += 7) {
      const week = dates.slice(i, i + 7);
      if (week.some((dateKey) => parseDateParts(dateKey).month === month)) {
        rows.push(week);
      }
    }
    return rows;
  }, [dates, month]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, CalendarTaskDTO[]>();
    for (const week of weeks) {
      for (const dateKey of week) {
        map.set(dateKey, getTasksForDay(tasks, dateKey, today));
      }
    }
    return map;
  }, [weeks, tasks, today]);

  function handleChipDrop(
    dayTasks: CalendarTaskDTO[],
    dateKey: string,
    draggedId: string,
    targetId: string,
    position: "before" | "after",
  ) {
    setDragOverDate(null);
    stopAutoScroll();
    const currentIds = dayTasks.map((t) => t.id);
    const reordered = computeReorderedIds(currentIds, draggedId, targetId, position);
    if (reordered && onReorderTasks) {
      onReorderTasks(reordered, dateKey);
      return;
    }
    if (!currentIds.includes(draggedId) && onDropTask) {
      onDropTask(draggedId, dateKey);
    }
  }

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
      <div
        ref={containerRef}
        onDragOver={handleScrollDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            stopAutoScroll();
          }
        }}
        onDrop={stopAutoScroll}
        className="flex-1 min-h-0 overflow-auto overscroll-y-contain"
      >
        <div className="flex min-w-[600px] flex-col">
          {/* Sticky day-of-week headers */}
          <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-border bg-background">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="border-r border-border/50 last:border-r-0 py-2 text-center text-xs font-semibold tracking-wider text-muted-foreground uppercase"
              >
                {label}
              </div>
            ))}
          </div>

          {/* Dynamic week rows — each row expands to fit its busiest day */}
          <div className="flex flex-col">
            {weeks.map((week) => (
              <div
                key={week[0]}
                className="grid grid-cols-7 border-b border-border last:border-b-0"
              >
                {week.map((dateKey) => {
                  const { day, month: cellMonth } = parseDateParts(dateKey);
                  const isCurrentMonth = cellMonth === month;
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
                        "group/cell flex min-w-0 flex-col border-r border-border last:border-r-0 min-h-[64px] p-1.5 cursor-pointer transition-colors",
                        !isCurrentMonth && "bg-muted/25",
                        isToday && "bg-primary/5",
                        isDraggingOver && "ring-2 ring-primary ring-inset bg-primary/10",
                        "hover:bg-accent/30",
                      )}
                      onClick={() => onDateClick(dateKey)}
                    >
                      {/* Day number & quick-add trigger */}
                      <div className="mb-1.5 flex shrink-0 items-center justify-between gap-1">
                        <span
                          className={cn(
                            "inline-flex h-6 w-6 items-center justify-center rounded-full text-sm font-semibold transition-colors",
                            isToday
                              ? "bg-primary text-primary-foreground"
                              : isCurrentMonth
                                ? "text-foreground"
                                : "text-muted-foreground/50",
                          )}
                        >
                          {day}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add task on ${dateKey}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onAddTask) {
                              onAddTask(dateKey);
                            } else {
                              onDateClick(dateKey);
                            }
                          }}
                          className="opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 transition-opacity flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* All tasks for this day — no clipping, reorderable */}
                      {dayTasks.length > 0 ? (
                        <div
                          className="flex flex-col gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {dayTasks.map((task) => (
                            <CalendarTaskChip
                              key={task.id}
                              task={task}
                              cellDate={dateKey}
                              compact
                              onClick={onTaskClick}
                              onChipDrop={(draggedId, targetId, pos) =>
                                handleChipDrop(dayTasks, dateKey, draggedId, targetId, pos)
                              }
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
