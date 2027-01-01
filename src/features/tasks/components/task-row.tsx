"use client";

import { Check, Clock, GripVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { localDateKey } from "@/lib/period";
import { getDaysCarried } from "@/lib/task-order";
import type { TaskDTO } from "@/features/tasks/hooks/use-planner-tasks";

interface TaskRowProps {
  task: TaskDTO;
  onToggleComplete: (id: string, completed: boolean) => void;
  onTitleCommit: (id: string, title: string) => void;
  onOpen: (task: TaskDTO) => void;
}

function formatMinutes(minutes: number | null): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/**
 * The single most-rendered surface in the product — every pixel here is
 * seen hundreds of times a session, so it gets the most design attention:
 * a tactile checkbox with a spring-in checkmark, a calm hover treatment
 * (background shift only, no layout jump), and crisp readable typography.
 */
export function TaskRow({ task, onToggleComplete, onTitleCommit, onOpen }: TaskRowProps) {
  const [editing, setEditing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function commit() {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== task.title) {
      onTitleCommit(task.id, trimmed);
    } else {
      setDraftTitle(task.title);
    }
  }

  const today = localDateKey();
  const isCarriedForward =
    task.level === "DAY" &&
    (task.periodKey < today || (Boolean(task.scheduledDate) && task.scheduledDate! < today)) &&
    !task.completed &&
    !task.skippedAt;
  const carriedFrom = task.scheduledDate ?? task.periodKey;
  const daysCarried = isCarriedForward ? getDaysCarried(carriedFrom, today) : 0;

  const estimate = formatMinutes(task.estimatedMinutes);
  const subtaskProgress =
    task.subtasks.length > 0
      ? `${task.subtasks.filter((s) => s.completed).length}/${task.subtasks.length}`
      : null;
  const hasMeta = Boolean(
    estimate ||
      subtaskProgress ||
      task.scheduledDate ||
      task.sourceLinkType ||
      task.skippedAt ||
      isCarriedForward,
  );

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={!editing}
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.setData("text/plain", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => setIsDragging(false)}
      onClick={() => !editing && onOpen(task)}
      onKeyDown={(e) => {
        if (!editing && (e.key === "Enter" || e.key === " ")) onOpen(task);
      }}
      className={cn(
        "group/row animate-in fade-in slide-in-from-top-0.5 relative flex items-start gap-2.5 rounded-lg px-2.5 py-2 duration-150",
        "transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none cursor-grab active:cursor-grabbing",
        isDragging && "opacity-45",
      )}
    >
      <GripVertical className="mt-[4px] h-4 w-4 shrink-0 text-muted-foreground/40 transition-colors group-hover/row:text-muted-foreground/80" />

      <button
        type="button"
        aria-label={task.completed ? "Mark as not done" : "Mark as done"}
        aria-pressed={task.completed}
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete(task.id, !task.completed);
        }}
        className={cn(
          "mt-[4px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-all duration-200 ease-out",
          "hover:scale-110 active:scale-95",
          task.completed
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/40 hover:border-primary/70",
        )}
      >
        <Check
          className={cn(
            "h-3 w-3 transition-all duration-200",
            task.completed ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
          strokeWidth={3}
        />
      </button>

      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            ref={inputRef}
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commit}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
              if (e.key === "Escape") {
                setDraftTitle(task.title);
                setEditing(false);
              }
            }}
            className="w-full rounded border-b border-primary/50 bg-transparent text-[15px] leading-snug outline-none"
          />
        ) : (
          <p
            onClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
            className={cn(
              "whitespace-normal break-words text-[15px] leading-snug transition-colors",
              task.completed ? "text-muted-foreground line-through" : "text-foreground",
            )}
          >
            {task.title}
          </p>
        )}

        {hasMeta && !editing ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
            {estimate ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {estimate}
              </span>
            ) : null}
            {task.scheduledDate ? (
              <span>
                {task.scheduledDate}
                {task.scheduledTime ? ` · ${task.scheduledTime}` : ""}
              </span>
            ) : null}
            {subtaskProgress ? <span>{subtaskProgress} subtasks</span> : null}
            {task.sourceLinkType === "IMPORTED" ? (
              <span className="rounded-full bg-muted px-1.5 py-[1px] text-[11px] italic">imported</span>
            ) : null}
            {task.sourceLinkType === "BROKEN_DOWN" ? (
              <span className="rounded-full bg-muted px-1.5 py-[1px] text-[11px] italic">from breakdown</span>
            ) : null}
            {task.skippedAt ? (
              <span className="rounded-full bg-amber-100 px-1.5 py-[1px] text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                skipped
              </span>
            ) : null}
            {isCarriedForward ? (
              <span
                title={
                  daysCarried > 0
                    ? `Carried forward for ${daysCarried} ${daysCarried === 1 ? "day" : "days"} (from ${carriedFrom})`
                    : "Carried forward"
                }
                className="rounded-full bg-amber-100 px-1.5 py-[1px] text-[11px] font-medium text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
              >
                {daysCarried > 0 ? `carried ${daysCarried}d` : "carried over"}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
