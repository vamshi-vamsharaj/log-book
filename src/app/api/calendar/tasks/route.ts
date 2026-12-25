import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { handleRouteError } from "@/lib/errors";
import { requireApiUser } from "@/lib/session";
import { addDays, isValidDateKey, localDateKey } from "@/lib/period";
import { db } from "@/lib/db";
import { TASK_SELECT } from "@/features/tasks/repositories/task.repository";

const querySchema = z.object({
  start: z.string().refine(isValidDateKey, "Invalid start date"),
  end: z.string().refine(isValidDateKey, "Invalid end date"),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const { start, end } = querySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );

    const today = localDateKey();
    const skipCutoff = new Date(`${addDays(start, -1)}T00:00:00.000Z`);

    // Fetch tasks that are:
    // 1. Scheduled within the requested range, OR
    // 2. Scheduled before the range start, still incomplete, and either unskipped
    //    or skipped within/after this range so carried days prior to skip stay visible.
    const tasks = await db.task.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        OR: [
          {
            scheduledDate: { gte: start, lte: end },
          },
          {
            scheduledDate: { lt: start },
            completed: false,
            OR: [{ skippedAt: null }, { skippedAt: { gte: skipCutoff } }],
          },
          {
            scheduledDate: { lt: start },
            completed: true,
            completedAt: { gte: skipCutoff },
          },
        ],
      },
      select: TASK_SELECT,
      orderBy: [
        { order: "asc" },
        { scheduledTime: "asc" },
        { createdAt: "asc" },
      ],
    });

    // Annotate tasks with carry-forward metadata
    const annotated = tasks.map((task) => ({
      ...task,
      isCarriedForward:
        task.scheduledDate !== null &&
        task.scheduledDate < today &&
        !task.completed &&
        !task.skippedAt,
      originalDate: task.scheduledDate ?? "",
    }));

    return NextResponse.json(annotated);
  } catch (error) {
    return handleRouteError(error);
  }
}
