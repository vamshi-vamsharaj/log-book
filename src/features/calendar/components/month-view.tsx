"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { getMonthGrid, getTasksForDay, parseDateParts, WEEKDAY_LABELS } from "@/features/calendar/utils";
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
}

export function MonthView({
  year,
  month,
  tasks,
  onTaskClick,
  onDateClick,
  onAddTask,
  onDropTask,
}: MonthViewProps) {
  const today = localDateKey();
  const dates = useMemo(() => getMonthGrid(year, month), [year, month]);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Split 42-day grid into week rows of 7 and drop trailing weeks that belong
  // entirely to the next month so we avoid unnecessary empty rows.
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

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-auto">
        <div className="flex min-w-[600px] flex-col">
          {/* Sticky day-of-week headers */}
          <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-border bg-background/95 backdrop-blur-sm">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="border-r border-border/50 last:border-r-0 py-2 text-center text-[11px] font-medium tracking-wider text-muted-foreground uppercase"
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
                        const taskId = e.dataTransfer.getData("text/plain");
                        if (taskId && onDropTask) {
                          onDropTask(taskId, dateKey);
                        }
                      }}
                      className={cn(
                        "group/cell flex min-w-0 flex-col border-r border-border last:border-r-0 min-h-[76px] p-1.5 cursor-pointer transition-colors",
                        !isCurrentMonth && "bg-muted/20",
                        isToday && "bg-primary/5",
                        isDraggingOver && "ring-2 ring-primary ring-inset bg-primary/10",
                        "hover:bg-accent/30",
                      )}
                      onClick={() => onDateClick(dateKey)}
                    >
                      {/* Day number & quick-add trigger */}
                      <div className="mb-1 flex shrink-0 items-center justify-between gap-1">
                        <span
                          className={cn(
                            "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium transition-colors",
                            isToday
                              ? "bg-primary text-primary-foreground font-semibold"
                              : isCurrentMonth
                                ? "text-foreground"
                                : "text-muted-foreground/45",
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
                          className="opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 transition-opacity flex h-5 w-5 items-center justify-center rounded text-muted-foreground/60 hover:text-foreground hover:bg-accent"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* All tasks for this day — no clipping or truncation */}
                      {dayTasks.length > 0 ? (
                        <div
                          className="flex flex-col gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {dayTasks.map((task) => (
                            <CalendarTaskChip
                              key={task.id}
                              task={task}
                              cellDate={dateKey}
                              compact
                              onClick={onTaskClick}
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
