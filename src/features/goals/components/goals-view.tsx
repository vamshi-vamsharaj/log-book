"use client";

import { ArrowRight, Check, Compass, Plus, Split, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BreakDownDialog } from "@/features/tasks/components/break-down-dialog";
import { TaskPeek } from "@/features/tasks/components/task-peek";
import {
  useCreateTask,
  usePeriodTasks,
  useUpdateTask,
  type TaskDTO,
} from "@/features/tasks/hooks/use-planner-tasks";
import {
  formatPeriodLabel,
  LEVEL_TO_SLUG,
  levelLabel,
  localDateKey,
  periodKeyFor,
  type PlanningLevel,
} from "@/lib/period";
import { cn } from "@/lib/utils";

const GOAL_HORIZONS: Array<{
  level: PlanningLevel;
  subtitle: string;
  accent: string;
}> = [
  { level: "YEAR", subtitle: "Long-term vision & annual milestones", accent: "text-primary" },
  { level: "SIX_MONTH", subtitle: "Half-year strategic priorities", accent: "text-indigo-500" },
  { level: "QUARTER", subtitle: "Quarterly deliverables & targets", accent: "text-violet-500" },
  { level: "MONTH", subtitle: "Monthly focus themes", accent: "text-blue-500" },
  { level: "WEEK", subtitle: "This week's core commitments", accent: "text-emerald-500" },
];

function HorizonGoalSection({
  level,
  periodKey,
  subtitle,
  accent,
  initialTasks,
  onOpenTask,
  onBreakDown,
}: {
  level: PlanningLevel;
  periodKey: string;
  subtitle: string;
  accent: string;
  initialTasks?: TaskDTO[];
  onOpenTask: (task: TaskDTO) => void;
  onBreakDown: (taskId: string) => void;
}) {
  const { data: tasks, isLoading } = usePeriodTasks(level, periodKey, initialTasks);
  const createTask = useCreateTask(level, periodKey);
  const updateTask = useUpdateTask(level, periodKey);
  const [draft, setDraft] = useState("");

  const list = tasks ?? [];
  const completedCount = list.filter((t) => t.completed).length;
  const progress = list.length > 0 ? Math.round((completedCount / list.length) * 100) : 0;

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setDraft("");
    createTask.mutate(trimmed);
  }

  return (
    <Card className="border border-border/80 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
              <Target className={cn("h-4 w-4", accent)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">{levelLabel(level)}</CardTitle>
                <Badge variant="outline" className="text-[11px] font-medium">
                  {formatPeriodLabel(level, periodKey)}
                </Badge>
              </div>
              <CardDescription className="text-xs">{subtitle}</CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs font-medium tabular-nums">
                {completedCount}/{list.length} done
              </p>
              <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
              <Link href={`/planner/${LEVEL_TO_SLUG[level]}?period=${periodKey}`}>
                Planner
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Add a ${levelLabel(level).toLowerCase()} goal...`}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            className="h-8 shrink-0 gap-1 text-xs"
            disabled={!draft.trim()}
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </form>

        {isLoading ? (
          <div className="space-y-2">
            <div className="h-9 animate-pulse rounded-lg bg-muted/60" />
            <div className="h-9 animate-pulse rounded-lg bg-muted/40" />
          </div>
        ) : list.length > 0 ? (
          <div className="space-y-1.5">
            {list.map((goal) => {
              const subTotal = goal.subtasks.length;
              const subDone = goal.subtasks.filter((s) => s.completed).length;
              return (
                <div
                  key={goal.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenTask(goal)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpenTask(goal)}
                  className="group flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-card/60 px-3 py-2 text-xs transition-colors hover:bg-accent/50"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <button
                      type="button"
                      aria-label={goal.completed ? "Mark goal incomplete" : "Mark goal complete"}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTask.mutate({ id: goal.id, completed: !goal.completed });
                      }}
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                        goal.completed
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40 hover:border-primary",
                      )}
                    >
                      {goal.completed && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "whitespace-normal break-words text-sm leading-snug",
                          goal.completed ? "text-muted-foreground/70 line-through" : "text-foreground",
                        )}
                      >
                        {goal.title}
                      </p>
                      {subTotal > 0 ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {subDone}/{subTotal} milestones completed
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {level !== "WEEK" && !goal.completed && (
                    <button
                      type="button"
                      title="Break down into smaller tasks"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBreakDown(goal.id);
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-md border border-border/70 px-2 py-1 text-[11px] font-medium text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100"
                    >
                      <Split className="h-3 w-3" />
                      Break down
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/60 px-4 py-3 text-xs text-muted-foreground">
            <Compass className="h-4 w-4 shrink-0 text-muted-foreground/50" />
            <span>No {levelLabel(level).toLowerCase()} goals set yet. Add one above to stay aligned.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function GoalsView({
  initialTasksByLevel,
}: {
  initialTasksByLevel?: Partial<Record<PlanningLevel, TaskDTO[]>>;
}) {
  const today = localDateKey();
  const [openTask, setOpenTask] = useState<TaskDTO | null>(null);
  const [breakDownTaskId, setBreakDownTaskId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      {GOAL_HORIZONS.map((horizon) => (
        <HorizonGoalSection
          key={horizon.level}
          level={horizon.level}
          periodKey={periodKeyFor(horizon.level, today)}
          subtitle={horizon.subtitle}
          accent={horizon.accent}
          initialTasks={initialTasksByLevel?.[horizon.level]}
          onOpenTask={setOpenTask}
          onBreakDown={setBreakDownTaskId}
        />
      ))}

      <TaskPeek
        task={openTask}
        level={openTask?.level ?? "MONTH"}
        periodKey={openTask?.periodKey ?? periodKeyFor("MONTH", today)}
        onClose={() => setOpenTask(null)}
      />

      <BreakDownDialog
        taskId={breakDownTaskId}
        defaultLevel="DAY"
        onClose={() => setBreakDownTaskId(null)}
      />
    </div>
  );
}
