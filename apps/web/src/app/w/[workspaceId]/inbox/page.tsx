import { Lens } from "@/components/lens";
import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { EmptyState, StatusPill } from "@strata/ui";
import { humanNotificationKind, humanNotificationState } from "@/lib/ux-copy";

export const metadata = {
  title: "Inbox",
};

export default async function InboxPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const notifications = store.listNotifications(ctx);
  const proposals = store.listProposals(ctx).filter((p) => p.status === "awaiting_review");

  return (
    <div className="max-w-[960px] space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Updates & decisions needing you
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
          Inbox
        </h1>
      </div>

      {proposals.length > 0 ? (
        <section className="border border-rule bg-paper">
          <div className="border-b border-rule px-4 py-3 font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Approvals waiting ({proposals.length})
          </div>
          <div className="divide-y divide-rule">
            {proposals.map((p) => (
              <Link
                key={p.id}
                href={p.signalId ? `/w/${workspaceId}/projects/${p.projectId}/impact/${p.signalId}` : `/w/${workspaceId}/approvals/${p.id}`}
                className="flex flex-col justify-between gap-2 border-l-4 border-decision px-4 py-4 hover:bg-[#F3F7F2] sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusPill tone="decision" label="Awaiting review" />
                    <span className="text-[15px] font-medium text-ink">{p.title}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-muted">{p.summary}</p>
                </div>
                <span className="font-mono text-[12px] text-ink">Review →</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="border border-rule bg-paper">
        <div className="border-b border-rule px-4 py-3 font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Activity & deadline notices
        </div>
        {notifications.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="You're all caught up"
              description="New mentions, schedule alerts, and approvals will appear here."
            />
          </div>
        ) : (
          <div className="divide-y divide-rule">
            {notifications.map((n) => (
              <Link
                key={n.id}
                href={n.href}
                className="block px-4 py-4 hover:bg-[#F3F7F2]"
                style={{
                  borderLeft: `4px solid ${n.kind === "risk" ? "#942D18" : n.kind === "deadline" ? "#F7CE29" : "#2453D6"}`,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[15px] font-medium text-ink">{n.title}</span>
                  <StatusPill tone={n.kind === "risk" ? "risk" : "evidence"} label={humanNotificationState(n.state)} />
                </div>
                <p className="mt-1 text-[13px] text-muted">{n.summary}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <Lens
        title="Attention by topic"
        description="See which notices are grouped together. Open the first item in a category to follow up."
        unit="Notifications"
        accent="#f7ce29"
        rows={[...new Set(notifications.map((n) => n.kind))].map((kind) => {
          const group = notifications.filter((n) => n.kind === kind);
          return {
            name: humanNotificationKind(kind),
            value: group.length,
            detail: group[0]!.summary,
            link: group[0]!.href,
          };
        })}
      />
    </div>
  );
}
