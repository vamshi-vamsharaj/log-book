import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageContainer } from "@/components/layout/page-container";
import { GoalsView } from "@/features/goals/components/goals-view";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Goals",
};

export default async function GoalsPage() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  return (
    <PageContainer
      title="Goals"
      description="Align your Year, Six-Month, Quarter, Month, and Week objectives in one place."
    >
      <GoalsView />
    </PageContainer>
  );
}
