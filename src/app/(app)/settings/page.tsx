import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageContainer } from "@/components/layout/page-container";
import { SettingsView } from "@/features/settings/components/settings-view";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  return (
    <PageContainer title="Settings" description="Configure Log-Book to fit how you work.">
      <SettingsView
        user={{
          name: user.name,
          email: user.email,
          image: user.image,
        }}
      />
    </PageContainer>
  );
}
