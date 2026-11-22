import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { handleRouteError, AppError } from "@/lib/errors";
import { isDemoUser } from "@/features/demo/demo.guard";
import { seedDemoData } from "@/features/demo/demo.service";

export async function POST() {
  try {
    const user = await requireApiUser();
    if (!isDemoUser(user)) {
      throw AppError.forbidden("Reset is only permitted for the demo user account");
    }

    await seedDemoData(user.id);
    return NextResponse.json({
      success: true,
      message: "Sample demo data has been refreshed successfully",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
