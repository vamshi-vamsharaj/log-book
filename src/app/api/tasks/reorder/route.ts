import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { handleRouteError } from "@/lib/errors";
import { requireApiUser } from "@/lib/session";
import { dateKeySchema } from "@/features/tasks/validations/task.validation";
import * as taskService from "@/features/tasks/services/task.service";

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(200),
  date: dateKeySchema.optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const { orderedIds, date } = reorderSchema.parse(await request.json());
    const result = await taskService.reorderTasks(user.id, orderedIds, date);
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
