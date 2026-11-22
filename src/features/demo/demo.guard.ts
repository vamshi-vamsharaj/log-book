import { AppError } from "@/lib/errors";
import { DEMO_USER_EMAIL } from "./demo.constants";

export function isDemoUser(user: { email: string } | null | undefined): boolean {
  return Boolean(user && user.email.toLowerCase() === DEMO_USER_EMAIL.toLowerCase());
}

export function assertNotDemoUserForDestructiveAction(
  user: { email: string },
  action = "Destructive operations",
) {
  if (isDemoUser(user)) {
    throw AppError.forbidden(
      `${action} are disabled in Demo Mode to preserve sample data for everyone. You can use 'Reset Data' to refresh the demo environment at any time.`,
    );
  }
}
