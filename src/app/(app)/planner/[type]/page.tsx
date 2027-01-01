import { notFound, redirect } from "next/navigation";

import { PlannerView } from "@/features/tasks/components/planner-view";
import * as taskService from "@/features/tasks/services/task.service";
import { serializeTaskDTO } from "@/features/tasks/utils/serialize-task";
import { currentPeriodKey, isValidPeriodKey, levelFromSlug, localDateKey } from "@/lib/period";
import { currentUser } from "@/lib/session";

interface PlannerPageProps {
  params: Promise<{ type: string }>;
  searchParams: Promise<{ period?: string }>;
}

export default async function PlannerPage({ params, searchParams }: PlannerPageProps) {
  const { type } = await params;
  const { period } = await searchParams;

  const level = levelFromSlug(type);
  if (!level) {
    notFound();
  }

  const user = await currentUser();
  if (!user) {
    redirect("/sign-in");
  }

  const today = localDateKey();
  const periodKey = period && isValidPeriodKey(level, period) ? period : currentPeriodKey(level, today);
  const rows = await taskService.listPeriodTasks(user.id, level, periodKey, true);
  const initialTasks = rows.map(serializeTaskDTO);

  return <PlannerView level={level} periodKey={periodKey} initialTasks={initialTasks} />;
}
