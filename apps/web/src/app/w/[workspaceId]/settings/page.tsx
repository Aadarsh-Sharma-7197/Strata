import { PracticeArchive } from "@/components/lens";
import Link from "next/link";
import { getCurrentUserId } from "@/lib/auth";
import { getStore } from "@strata/db";

export const metadata = {
  title: "Settings",
};

export default async function SettingsIndexPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);

  const links = [
    {
      href: `/w/${workspaceId}/settings/audit`,
      title: "Audit Trail",
      desc: "Immutable log of human, agent, and system actions with outcomes and trace IDs.",
    },
    {
      href: `/w/${workspaceId}/settings/usage`,
      title: "Usage & Quotas",
      desc: "AI mode, atomic daily ceilings (20 global / 5 user), Atlas M0 storage cap, and privacy.",
    },
    {
      href: `/w/${workspaceId}/settings/integrations`,
      title: "Integrations",
      desc: "Connection status for GitHub, Google Calendar, and intentional .eml import.",
    },
    {
      href: `/w/${workspaceId}/settings/notifications`,
      title: "Notification Preferences",
      desc: "Quiet hours, timezone, and deadline reminder switches.",
    },
  ];

  return (
    <div className="max-w-[960px] space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Workspace administration · Role: {ctx.workspaceRole}
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">Settings</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="border border-rule bg-paper p-5 transition-colors hover:border-ink"
          >
            <h2 className="text-[18px] font-medium text-ink">{l.title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{l.desc}</p>
            <div className="mt-4 font-mono text-[11px] uppercase text-ink">Open →</div>
          </Link>
        ))}
      </div>
      <PracticeArchive />
    </div>
  );
}
