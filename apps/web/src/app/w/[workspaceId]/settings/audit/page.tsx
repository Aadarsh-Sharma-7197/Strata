import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Audit Trail",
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

  return (
    <div className="max-w-[1160px] space-y-5">
      <Link href={`/w/${workspaceId}/settings`} className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink">
        ← Back to settings
      </Link>
      <div>
        <span className="font-mono text-[11px] uppercase text-muted">Append-only authorized log</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Audit trail</h1>
      </div>

      <div className="overflow-x-auto border border-rule bg-paper">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="border-b border-rule bg-[#F6F8F5] font-mono text-[11px] uppercase text-muted">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Operation</th>
              <th className="px-4 py-3">Outcome</th>
              <th className="px-4 py-3">Summary</th>
              <th className="px-4 py-3">Trace</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {events.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted">{e.createdAt.slice(0, 19).replace("T", " ")}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px]">{e.actorType}:{e.actorId}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">{e.operation}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <StatusPill
                    tone={e.outcome === "applied" ? "work" : e.outcome === "denied" || e.outcome === "failed" ? "risk" : "neutral"}
                    label={e.outcome}
                  />
                </td>
                <td className="px-4 py-3 text-muted">{e.summary}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted">{e.traceId}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
