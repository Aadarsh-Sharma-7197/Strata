import { PracticeArchive } from "@/components/lens";
import Link from "next/link";
import { getCurrentUserId } from "@/lib/auth";
import { getStore } from "@strata/db";
import { humanRole } from "@/lib/ux-copy";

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

  const groups = [
    {
      heading: "Personal",
      items: [
        {
          href: `/w/${workspaceId}/settings/notifications`,
          title: "Notifications",
          desc: "Choose which reminders, mentions, and alerts you want to receive.",
        },
      ],
    },
    {
      heading: "Connections",
      items: [
        {
          href: `/w/${workspaceId}/settings/integrations`,
          title: "Connected apps",
          desc: "See what's connected across GitHub, Google Calendar, and imported files.",
        },
      ],
    },
    {
      heading: "Administration",
      items: [
        {
          href: `/w/${workspaceId}/settings/audit`,
          title: "Activity history",
          desc: "See who changed dates, posted updates, or approved schedule changes.",
        },
        {
          href: `/w/${workspaceId}/settings/usage`,
          title: "Usage & privacy",
          desc: "Review daily AI allowances, storage usage, and privacy settings.",
        },
      ],
    },
  ];

  return (
    <div className="max-w-[960px] space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Workspace settings · {humanRole(ctx.workspaceRole)}
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">Settings</h1>
      </div>

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.heading} className="space-y-3">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              {group.heading}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {group.items.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="border border-rule bg-paper p-5 transition-colors hover:border-ink"
                >
                  <h3 className="text-[18px] font-medium text-ink">{l.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{l.desc}</p>
                  <div className="mt-4 font-mono text-[11px] uppercase text-ink">Open →</div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <PracticeArchive />
    </div>
  );
}
