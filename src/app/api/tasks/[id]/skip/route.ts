import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { handleRouteError } from "@/lib/errors";
import { requireApiUser } from "@/lib/session";
import { dateKeySchema } from "@/features/tasks/validations/task.validation";
import * as taskService from "@/features/tasks/services/task.service";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const skipBodySchema = z
  .object({
    date: dateKeySchema.optional(),
  })
  .optional();

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const rawBody = await request.json().catch(() => undefined);
    const parsed = skipBodySchema.parse(rawBody);
    const task = await taskService.skipTask(user.id, id, parsed?.date);
    return NextResponse.json(task);
  } catch (error) {
    return handleRouteError(error);
  }
}
