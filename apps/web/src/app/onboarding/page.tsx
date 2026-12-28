import { redirect } from "next/navigation";
import { listUserWorkspaces } from "@strata/db";
import { pageUser } from "@/lib/real-auth";
import { OnboardingClient } from "@/components/onboarding-client";

export const metadata = {
  title: "Onboarding",
};

export default async function OnboardingPage() {
  const user = await pageUser();
  if (!user) {
    redirect("/signin");
  }
  const workspaces = await listUserWorkspaces(user.id);
  return <OnboardingClient user={user} existingWorkspaces={workspaces} />;
}
