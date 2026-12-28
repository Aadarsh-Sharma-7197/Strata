import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Approval Receipt",
};

export default async function ApprovalReceiptPage({
  params,
}: {
  params: Promise<{ workspaceId: string; proposalId: string }>;
}) {
  const { workspaceId, proposalId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  let ctx, proposal;
  try {
    ctx = store.getAuthContext(workspaceId, userId);
    proposal = store.getProposal(ctx, proposalId);
  } catch {
    notFound();
  }

  const receipt = store.receipts.find(
    (r) => r.workspaceId === workspaceId && r.proposalId === proposal.id,
  );
  const users = store.listUsersInWorkspace(ctx);
  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? id ?? "—";

  return (
    <div className="max-w-[960px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/w/${workspaceId}/projects/${proposal.projectId}/impact/${proposal.signalId ?? ""}`}
          className="font-mono text-[12px] uppercase tracking-[0.04em] text-muted hover:text-ink"
        >
          ← Back to impact review
        </Link>
        <StatusPill
          tone={proposal.status === "applied" ? "work" : proposal.status === "superseded" ? "neutral" : "decision"}
          label={proposal.status.replace("_", " ")}
        />
      </div>

      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Canonical proposal · {proposal.id} · rev {proposal.revision} · {proposal.digest}
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
          {receipt ? `Execution receipt · ${receipt.id}` : proposal.title}
        </h1>
        <p className="mt-2 text-[15px] text-muted">{proposal.summary}</p>
      </div>

      {receipt ? (
        <section className="border border-work-side/50 bg-work-tint/30 p-5">
          <dl className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-4">
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Approved by</dt>
              <dd className="mt-0.5 font-medium text-ink">{userName(receipt.approvedBy)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Applied at</dt>
              <dd className="mt-0.5 font-mono text-ink">{receipt.appliedAt.slice(0, 19).replace("T", " ")}Z</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Operation ID</dt>
              <dd className="mt-0.5 font-mono text-ink">{receipt.operationId}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Idempotency key</dt>
              <dd className="mt-0.5 font-mono text-ink break-all">{receipt.idempotencyKey}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="border border-rule bg-paper">
        <div className="border-b border-rule bg-[#F6F8F5] px-5 py-3 font-mono text-[11px] uppercase text-muted">
          Committed changes ({(receipt?.changes ?? proposal.items).length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead className="border-b border-rule font-mono text-[11px] uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Task</th>
                <th className="px-5 py-3">Field</th>
                <th className="px-5 py-3">Old value</th>
                <th className="px-5 py-3">New value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {(receipt?.changes ?? proposal.items.map((it) => ({
                taskId: it.targetId ?? it.id,
                taskKey: it.taskKey ?? "—",
                field: it.field,
                oldValue: it.oldValue,
                newValue: it.newValue,
              }))).map((ch) => (
                <tr key={ch.taskId}>
                  <td className="px-5 py-3 font-mono text-[13px] font-medium text-ink">
                    <Link
                      href={`/w/${workspaceId}/projects/${proposal.projectId}/work/${ch.taskId}`}
                      className="text-impact hover:underline"
                    >
                      {ch.taskKey}
                    </Link>
                  </td>
                  <td className="px-5 py-3 font-mono text-[12px] text-muted">{ch.field}</td>
                  <td className="px-5 py-3 font-mono text-[13px] tabular-nums text-muted">
                    {formatShortDate(ch.oldValue)}
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px] font-medium tabular-nums text-ink">
                    {formatShortDate(ch.newValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {proposal.sourceQuote ? (
        <section className="border border-rule bg-evidence-tint p-5">
          <div className="font-mono text-[11px] uppercase text-muted">Source evidence</div>
          <p className="mt-2 text-[15px] text-ink">“{proposal.sourceQuote}”</p>
          <div className="mt-3">
            <Link
              href={`/w/${workspaceId}/projects/${proposal.projectId}/discussion`}
              className="font-mono text-[12px] uppercase text-impact underline underline-offset-4"
            >
              Open source thread →
            </Link>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-4">
        <Link
          href={`/w/${workspaceId}/settings/audit`}
          className="font-mono text-[12px] uppercase text-ink underline underline-offset-4"
        >
          View full audit trail →
        </Link>
        <Link
          href={`/w/${workspaceId}/projects/${proposal.projectId}/timeline`}
          className="font-mono text-[12px] uppercase text-ink underline underline-offset-4"
        >
          View updated timeline →
        </Link>
      </div>
    </div>
  );
}
