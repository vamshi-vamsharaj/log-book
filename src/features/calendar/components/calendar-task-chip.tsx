"use client";

import { AlertCircle, Check, Clock, RotateCcw, SkipForward } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { getDaysCarried } from "@/lib/task-order";
import { formatDuration, formatTime, getSkipDateKey, isTaskCompletedOnDate, todayKey } from "@/features/calendar/utils";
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
  onChipDrop?: (
    draggedTaskId: string,
    targetTaskId: string,
    position: "before" | "after",
  ) => void;
}

/**
 * A task card rendered inside a calendar cell.
 * - Always displays the full task title cleanly without truncation.
 * - Supports drag-and-drop reordering within a day or moving across days.
 * - Completed tasks get a strikethrough + muted colour.
 * - Original past date uncompleted tasks get a rose left border + "Not done" badge.
 * - Carried-forward tasks get an amber left border + "Carried" / "carried over" badge.
 * - Skipped tasks get an amber/yellow "skipped" badge with unskip option.
 */
export function CalendarTaskChip({
  task,
  cellDate,
  compact,
  onClick,
  onChipDrop,
}: CalendarTaskChipProps) {
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dropPosition, setDropPosition] = useState<"before" | "after" | null>(null);
  const updateTask = useCalendarUpdateTask();
  const skipTask = useSkipTask();
  const unskipTask = useUnskipTask();

  const today = todayKey();
  const isCompletedOnCell = isTaskCompletedOnDate(task, cellDate);
  const skipDate = getSkipDateKey(task);
  // A task is only shown as skipped on or after the day it was skipped;
  // earlier carried days continue showing its carried/not-done history.
  const isSkipped = Boolean(skipDate) && (cellDate ? cellDate >= skipDate! : true);

  // Is this chip rendered on a past date where it was originally scheduled and left uncompleted?
  const isPastCell = Boolean(cellDate) && cellDate! < today;
  const isOriginalPastUncompleted =
    isPastCell &&
    task.scheduledDate === cellDate &&
    !isCompletedOnCell &&
    !isSkipped;

  // Is this chip rendered on a subsequent day (after original date, up through today) as a carried-forward task?
  const isCarriedForward =
    Boolean(cellDate) &&
    Boolean(task.scheduledDate) &&
    task.scheduledDate! < cellDate! &&
    cellDate! <= today &&
    !isCompletedOnCell &&
    !isSkipped;

  const daysCarried =
    isCarriedForward && task.scheduledDate && cellDate
      ? getDaysCarried(task.scheduledDate, cellDate)
      : 0;
  const carriedLabel =
    daysCarried > 0
      ? `Carried forward for ${daysCarried} ${daysCarried === 1 ? "day" : "days"} (from ${task.originalDate})`
      : `Carried over from ${task.originalDate}`;

  function handleToggleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    const nextCompleted = !isCompletedOnCell;
    const completedAt =
      nextCompleted && cellDate && cellDate < today
        ? new Date(`${cellDate}T12:00:00`).toISOString()
        : undefined;
    updateTask.mutate({
      id: task.id,
      completed: nextCompleted,
      ...(completedAt ? { completedAt } : {}),
    });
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
    compact && (isOriginalPastUncompleted || isCarriedForward || (isSkipped && !isCompletedOnCell));

  return (
    <div
      role="button"
      tabIndex={0}
      data-reorder-id={task.id}
      draggable
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.setData("text/plain", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => {
        setIsDragging(false);
        setDropPosition(null);
      }}
      onDragOver={
        onChipDrop
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "move";
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
              if (dropPosition !== pos) setDropPosition(pos);
            }
          : undefined
      }
      onDragLeave={
        onChipDrop
          ? (e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDropPosition(null);
              }
            }
          : undefined
      }
      onDrop={
        onChipDrop
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
              setDropPosition(null);
              const draggedId = e.dataTransfer.getData("text/plain");
              if (draggedId) {
                onChipDrop(draggedId, task.id, pos);
              }
            }
          : undefined
      }
      onClick={() => onClick(task)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick(task)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={
        isOriginalPastUncompleted
          ? `${task.title} — Scheduled for ${task.scheduledDate}, not completed`
          : isCarriedForward
            ? `${task.title} — ${carriedLabel}`
            : task.scheduledTime
              ? `${formatTime(task.scheduledTime)} · ${task.title}`
              : task.title
      }
      className={cn(
        "group/chip relative flex min-w-0 cursor-grab active:cursor-grabbing select-none items-start rounded-md transition-colors duration-150",
        compact ? "gap-1.5 px-2 py-1 text-[13px]" : "gap-2 px-2.5 py-1.5 text-sm",
        "border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        isDragging && "opacity-45",
        dropPosition === "before" &&
          "before:pointer-events-none before:absolute before:inset-x-1 before:-top-0.5 before:h-0.5 before:rounded-full before:bg-primary",
        dropPosition === "after" &&
          "after:pointer-events-none after:absolute after:inset-x-1 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary",
        isCompletedOnCell
          ? "border-border/50 bg-muted/50 text-muted-foreground"
          : isOriginalPastUncompleted
            ? "border-l-2 border-l-rose-500 border-t-border/50 border-r-border/50 border-b-border/50 bg-rose-50/70 text-foreground dark:bg-rose-950/30"
            : isCarriedForward
              ? "border-l-2 border-l-amber-500 border-t-border/50 border-r-border/50 border-b-border/50 bg-amber-50/70 text-foreground dark:bg-amber-950/25"
              : isSkipped
                ? "border-border/50 bg-muted/40 text-muted-foreground"
                : "border-border/60 bg-card text-foreground hover:bg-accent/60 hover:border-border",
      )}
    >
      {/* Complete button */}
      <button
        type="button"
        aria-label={isCompletedOnCell ? "Mark as not done" : "Mark as done"}
        onClick={handleToggleComplete}
        className={cn(
          "mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-all",
          isCompletedOnCell
            ? "border-primary bg-primary text-primary-foreground"
            : isOriginalPastUncompleted
              ? "border-rose-400 bg-rose-100/60 hover:border-rose-600 dark:border-rose-700 dark:bg-rose-950/40"
              : "border-muted-foreground/45 hover:border-primary/70",
        )}
      >
        {isCompletedOnCell && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </button>

      {/* Task info — full wrapping title */}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "whitespace-normal break-words font-medium leading-[1.35]",
            isCompletedOnCell && "font-normal line-through opacity-75",
            isSkipped && !isCompletedOnCell && "opacity-65",
          )}
        >
          {!compact && task.scheduledTime ? (
            <span className="mr-1.5 font-normal text-muted-foreground">{formatTime(task.scheduledTime)}</span>
          ) : null}
          {task.title}
        </p>

        {/* Compact status badges placed cleanly below title */}
        {hasCompactBadges ? (
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {isOriginalPastUncompleted ? (
              <span
                title="Not completed on this day"
                className="inline-flex items-center rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
              >
                Not done
              </span>
            ) : null}
            {isCarriedForward ? (
              <span
                title={carriedLabel}
                className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
              >
                {daysCarried > 0 ? `Carried ${daysCarried}d` : "Carried"}
              </span>
            ) : null}
            {isSkipped && !isCompletedOnCell ? (
              <span className="inline-flex items-center rounded bg-amber-100/90 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Skipped
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Detailed tags for Week / Day / Agenda view */}
        {!compact && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {task.estimatedMinutes ? (
              <span className="inline-flex items-center gap-0.5">
                <Clock className="h-3 w-3" />
                {formatDuration(task.estimatedMinutes)}
              </span>
            ) : null}

            {isOriginalPastUncompleted ? (
              <span
                title="This task was scheduled for this day but was not completed"
                className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                Not completed
              </span>
            ) : null}

            {isCarriedForward ? (
              <span
                title={carriedLabel}
                className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/50 dark:text-amber-400"
              >
                {daysCarried > 0 ? `carried ${daysCarried}d` : "carried over"}
              </span>
            ) : null}

            {isSkipped && !isCompletedOnCell ? (
              <button
                type="button"
                onClick={handleUnskip}
                title="Click to unskip task"
                className="inline-flex items-center gap-1 rounded bg-amber-100/90 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 transition-colors hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <RotateCcw className="h-3 w-3" />
                skipped
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Skip / Unskip floating hover button */}
      {hovered && !task.completed && (
        <div
          className="absolute right-1 top-1 flex items-center gap-0.5 rounded border border-border/50 bg-card p-0.5 shadow-xs"
          onClick={(e) => e.stopPropagation()}
        >
          {!isSkipped ? (
            <button
              type="button"
              aria-label="Skip task"
              onClick={handleSkip}
              title="Skip this task"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-amber-600"
            >
              <SkipForward className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Unskip task"
              onClick={handleUnskip}
              title="Unskip task (resume)"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-amber-600 transition-colors hover:bg-amber-100 hover:text-amber-800 dark:hover:bg-amber-950/60 dark:hover:text-amber-300"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
