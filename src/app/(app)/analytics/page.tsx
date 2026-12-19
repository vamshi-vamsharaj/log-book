import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageContainer } from "@/components/layout/page-container";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";
import { getAnalyticsSummary } from "@/features/analytics/services/analytics.service";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Analytics",
};

export default async function AnalyticsPage() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const summary = await getAnalyticsSummary(user.id);

  return (
    <PageContainer
      title="Analytics"
      description="Understand your execution rate, focus time, carry-forward habits, and lending recovery."
    >
      <AnalyticsDashboard data={summary} />
    </PageContainer>
  );
}
