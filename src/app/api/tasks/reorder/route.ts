import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { handleRouteError } from "@/lib/errors";
import { requireApiUser } from "@/lib/session";
import * as taskService from "@/features/tasks/services/task.service";

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(200),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const { orderedIds } = reorderSchema.parse(await request.json());
    const result = await taskService.reorderTasks(user.id, orderedIds);
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
