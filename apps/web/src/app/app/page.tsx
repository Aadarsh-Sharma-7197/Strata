import { redirect } from "next/navigation";
import { listUserWorkspaces } from "@strata/db";
import { pageUser } from "@/lib/real-auth";
export default async function Workspace() {
  const u = await pageUser();
  if (!u) redirect("/signin");
  const all = await listUserWorkspaces(u.id);
  if (u.onboardingStep < 6 || !all.length) redirect("/onboarding");
  redirect("/app/w/" + (all.find((w) => w.id === u.preferredWorkspaceId) ?? all[0]!).id);
}
