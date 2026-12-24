"use client";

import { AlertCircle, Check, Clock, RotateCcw, SkipForward } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { formatDuration, formatTime, getSkipDateKey, todayKey } from "@/features/calendar/utils";
import {
  useCalendarUpdateTask,
  useSkipTask,
  useUnskipTask,
} from "@/features/calendar/hooks/use-calendar-tasks";
import type { CalendarTaskDTO } from "@/features/calendar/hooks/use-calendar-tasks";

interface CalendarTaskChipProps {
  task: CalendarTaskDTO;
  /** The date key ("YYYY-MM-DD") of the calendar cell or column where this chip is rendered */
  cellDate?: string;
  /** Show compact layout (used in Month view grid) */
  compact?: boolean;
  onClick: (task: CalendarTaskDTO) => void;
}

/**
 * A task card rendered inside a calendar cell.
 * - Always displays the full task title without truncation.
 * - Completed tasks get a strikethrough + muted colour.
 * - Original past date uncompleted tasks get a rose left border + "Not done" badge.
 * - Carried-forward tasks get an amber left border + "Carried" / "carried over" badge.
 * - Skipped tasks get an amber/yellow "skipped" badge with unskip option.
 */
export function CalendarTaskChip({ task, cellDate, compact, onClick }: CalendarTaskChipProps) {
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const updateTask = useCalendarUpdateTask();
  const skipTask = useSkipTask();
  const unskipTask = useUnskipTask();

  const today = todayKey();
  const skipDate = getSkipDateKey(task);
  // A task is only shown as skipped on or after the day it was skipped;
  // earlier carried days continue showing its carried/not-done history.
  const isSkipped = Boolean(skipDate) && (cellDate ? cellDate >= skipDate! : true);

  // Is this chip rendered on a past date where it was originally scheduled and left uncompleted?
  const isPastCell = Boolean(cellDate) && cellDate! < today;
  const isOriginalPastUncompleted =
    isPastCell &&
    task.scheduledDate === cellDate &&
    !task.completed &&
    !isSkipped;

  // Is this chip rendered on a subsequent day (after original date, up through today) as a carried-forward task?
  const isCarriedForward =
    Boolean(cellDate) &&
    Boolean(task.scheduledDate) &&
    task.scheduledDate! < cellDate! &&
    cellDate! <= today &&
    !task.completed &&
    !isSkipped;

  function handleToggleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    updateTask.mutate({ id: task.id, completed: !task.completed });
  }

  function handleSkip(e: React.MouseEvent) {
    e.stopPropagation();
    skipTask.mutate({ id: task.id, date: cellDate ?? today });
  }

  function handleUnskip(e: React.MouseEvent) {
    e.stopPropagation();
    unskipTask.mutate(task.id);
  }

  const hasCompactBadges =
    compact && (isOriginalPastUncompleted || isCarriedForward || (isSkipped && !task.completed));

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.setData("text/plain", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => setIsDragging(false)}
      onClick={() => onClick(task)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick(task)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={
        isOriginalPastUncompleted
          ? `${task.title} — Scheduled for ${task.scheduledDate}, not completed`
          : isCarriedForward
            ? `${task.title} — Carried forward from ${task.originalDate}`
            : task.scheduledTime
              ? `${formatTime(task.scheduledTime)} · ${task.title}`
              : task.title
      }
      className={cn(
        "group/chip relative flex min-w-0 cursor-pointer select-none items-start rounded-md transition-all duration-150",
        compact ? "gap-1.5 px-1.5 py-1 text-[11px]" : "gap-1.5 px-2 py-1.5 text-xs",
        "border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        isDragging && "opacity-45",
        task.completed
          ? "border-border/40 bg-muted/50 text-muted-foreground/60"
          : isOriginalPastUncompleted
            ? "border-l-2 border-l-rose-500 border-t-border/40 border-r-border/40 border-b-border/40 bg-rose-50/50 text-foreground dark:bg-rose-950/25"
            : isCarriedForward
              ? "border-l-2 border-l-amber-500 border-t-border/40 border-r-border/40 border-b-border/40 bg-amber-50/50 text-foreground dark:bg-amber-950/20"
              : isSkipped
                ? "border-border/40 bg-muted/30 text-muted-foreground/70"
                : "border-border/40 bg-card text-foreground hover:bg-accent/60 hover:border-border",
      )}
    >
      {/* Complete button */}
      <button
        type="button"
        aria-label={task.completed ? "Mark as not done" : "Mark as done"}
        onClick={handleToggleComplete}
        className={cn(
          "mt-[2px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-all",
          task.completed
            ? "border-primary bg-primary text-primary-foreground"
            : isOriginalPastUncompleted
              ? "border-rose-400 bg-rose-100/60 hover:border-rose-600 dark:border-rose-700 dark:bg-rose-950/40"
              : "border-muted-foreground/40 hover:border-primary/70",
        )}
      >
        {task.completed && <Check className="h-2 w-2" strokeWidth={3} />}
      </button>

      {/* Task info — full wrapping title */}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "whitespace-normal break-words leading-snug",
            task.completed && "line-through",
            isSkipped && !task.completed && "opacity-60",
          )}
        >
          {!compact && task.scheduledTime ? (
            <span className="mr-1 font-medium opacity-70">{formatTime(task.scheduledTime)}</span>
          ) : null}
          {task.title}
        </p>

        {/* Compact status badges placed cleanly below title */}
        {hasCompactBadges ? (
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {isOriginalPastUncompleted ? (
              <span
                title="Not completed on this day"
                className="inline-flex items-center rounded bg-rose-100 px-1 py-px text-[9px] font-semibold leading-none text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
              >
                Not done
              </span>
            ) : null}
            {isCarriedForward ? (
              <span
                title={`Carried over from ${task.originalDate}`}
                className="inline-flex items-center rounded bg-amber-100 px-1 py-px text-[9px] font-semibold leading-none text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
              >
                Carried
              </span>
            ) : null}
            {isSkipped && !task.completed ? (
              <span className="inline-flex items-center rounded bg-amber-100/90 px-1 py-px text-[9px] font-medium leading-none text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Skipped
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Detailed tags for Week / Day / Agenda view */}
        {!compact && (
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 opacity-80">
            {task.estimatedMinutes ? (
              <span className="inline-flex items-center gap-0.5 text-muted-foreground">
                <Clock className="h-2.5 w-2.5" />
                {formatDuration(task.estimatedMinutes)}
              </span>
            ) : null}

            {isOriginalPastUncompleted ? (
              <span
                title="This task was scheduled for this day but was not completed"
                className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-px text-[10px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <AlertCircle className="h-2.5 w-2.5 text-rose-600 dark:text-rose-400" />
                Not completed
              </span>
            ) : null}

            {isCarriedForward ? (
              <span
                title={`Carried over from ${task.originalDate}`}
                className="rounded bg-amber-100 px-1.5 py-px text-[10px] font-medium text-amber-700 dark:bg-amber-900/50 dark:text-amber-400"
              >
                carried over
              </span>
            ) : null}

            {isSkipped && !task.completed ? (
              <button
                type="button"
                onClick={handleUnskip}
                title="Click to unskip task"
                className="inline-flex items-center gap-0.5 rounded bg-amber-100/90 px-1 py-px text-[10px] font-medium text-amber-800 transition-colors hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                skipped
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Skip / Unskip floating hover button so text never shifts */}
      {hovered && !task.completed && (
        <div
          className="absolute right-1 top-1 flex items-center gap-0.5 rounded bg-card/95 p-0.5 shadow-xs backdrop-blur-xs"
          onClick={(e) => e.stopPropagation()}
        >
          {!isSkipped ? (
            <button
              type="button"
              aria-label="Skip task"
              onClick={handleSkip}
              title="Skip this task"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted-foreground/70 transition-colors hover:bg-accent hover:text-amber-600"
            >
              <SkipForward className="h-2.5 w-2.5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Unskip task"
              onClick={handleUnskip}
              title="Unskip task (resume)"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-amber-600 transition-colors hover:bg-amber-100 hover:text-amber-800 dark:hover:bg-amber-950/60 dark:hover:text-amber-300"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
