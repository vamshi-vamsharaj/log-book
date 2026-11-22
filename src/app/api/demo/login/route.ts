import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ensureDemoUser } from "@/features/demo/demo.service";
import { DEMO_USER_EMAIL, DEMO_PASSWORD } from "@/features/demo/demo.constants";

export async function POST() {
  try {
    await ensureDemoUser();

    // Call Better Auth to generate a valid session and cookies
    const authRes = await auth.api.signInEmail({
      body: {
        email: DEMO_USER_EMAIL,
        password: DEMO_PASSWORD,
      },
      asResponse: true,
    });

    const response = NextResponse.json({
      success: true,
      redirectTo: "/dashboard",
    });

    // Copy cookies from Better Auth into the NextResponse
    const cookies =
      typeof authRes.headers.getSetCookie === "function"
        ? authRes.headers.getSetCookie()
        : [authRes.headers.get("set-cookie")].filter(Boolean);

    for (const cookie of cookies) {
      if (cookie) {
        response.headers.append("set-cookie", cookie);
      }
    }

    return response;
  } catch (error) {
    console.error("Demo login error:", error);
    return NextResponse.json(
      { error: { message: "Failed to initiate Demo Mode" } },
      { status: 500 },
    );
  }
}
