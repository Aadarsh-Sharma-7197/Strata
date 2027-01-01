import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanOperation, humanOutcome, humanTimestamp } from "@/lib/ux-copy";

export const metadata = {
  title: "Activity History",
};

export default async function AuditSettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const events = store.listAudit(ctx);
  const users = store.listUsersInWorkspace(ctx);
  const actorLabel = (actorType: string, actorId: string) => {
    if (actorType === "system") return "Strata";
    if (actorType === "agent") return "Strata AI";
    return users.find((u) => u.id === actorId)?.name ?? "Team member";
  };

  return (
    <div className="max-w-[1160px] space-y-5">
      <Link href={`/w/${workspaceId}/settings`} className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink">
        ← Back to settings
      </Link>
      <div>
        <span className="font-mono text-[11px] uppercase text-muted">Full record of workspace updates</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Activity history</h1>
      </div>

      <div role="region" aria-label="Activity history" tabIndex={0} className="overflow-x-auto border border-rule bg-paper">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="border-b border-rule bg-[#F6F8F5] font-mono text-[11px] uppercase text-muted">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Result</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {events.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap px-4 py-3 text-[12px] text-muted">{humanTimestamp(e.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-[13px] font-medium text-ink">{actorLabel(e.actorType, e.actorId)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">{humanOperation(e.operation)}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <StatusPill
                    tone={e.outcome === "applied" ? "work" : e.outcome === "denied" || e.outcome === "failed" ? "risk" : "neutral"}
                    label={humanOutcome(e.outcome)}
                  />
                </td>
                <td className="px-4 py-3 text-muted">{e.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
