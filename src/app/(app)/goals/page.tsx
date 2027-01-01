import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageContainer } from "@/components/layout/page-container";
import { GoalsView } from "@/features/goals/components/goals-view";
import * as taskService from "@/features/tasks/services/task.service";
import { serializeTaskDTO } from "@/features/tasks/utils/serialize-task";
import type { TaskDTO } from "@/features/tasks/hooks/use-planner-tasks";
import { localDateKey, periodKeyFor, type PlanningLevel } from "@/lib/period";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Goals",
};

const GOAL_LEVELS: PlanningLevel[] = ["YEAR", "SIX_MONTH", "QUARTER", "MONTH", "WEEK"];

export default async function GoalsPage() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const today = localDateKey();
  const periods = GOAL_LEVELS.map((level) => ({
    level,
    periodKey: periodKeyFor(level, today),
  }));

  const rows = await taskService.listMultiPeriodTasks(user.id, periods);
  const initialTasksByLevel: Partial<Record<PlanningLevel, TaskDTO[]>> = {};
  for (const level of GOAL_LEVELS) {
    initialTasksByLevel[level] = [];
  }
  for (const row of rows) {
    const bucket = initialTasksByLevel[row.level];
    if (bucket) {
      bucket.push(serializeTaskDTO(row));
    }
  }

  return (
    <PageContainer
      title="Goals"
      description="Align your Year, Six-Month, Quarter, Month, and Week objectives in one place."
    >
      <GoalsView initialTasksByLevel={initialTasksByLevel} />
    </PageContainer>
  );
}
