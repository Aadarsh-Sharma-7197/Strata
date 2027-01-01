import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { StatusPill } from "@strata/ui";
import { humanFieldName, humanProposalStatus, humanTimestamp } from "@/lib/ux-copy";

export const metadata = {
  title: "Change Summary",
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
  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Team member";

  return (
    <div className="max-w-[960px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={proposal.signalId ? `/w/${workspaceId}/projects/${proposal.projectId}/impact/${proposal.signalId}` : `/w/${workspaceId}/inbox`}
          className="font-mono text-[12px] uppercase tracking-[0.04em] text-muted hover:text-ink"
        >
          {proposal.signalId ? "← Back to review" : "← Back to inbox"}
        </Link>
        <StatusPill
          tone={proposal.status === "applied" ? "work" : proposal.status === "superseded" ? "neutral" : "decision"}
          label={humanProposalStatus(proposal.status)}
        />
      </div>

      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Schedule change summary
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
          {receipt ? "Changes applied" : proposal.title}
        </h1>
        <p className="mt-2 text-[15px] text-muted">{proposal.summary}</p>
      </div>

      {receipt ? (
        <section className="border border-work-side/50 bg-work-tint/30 p-5">
          <dl className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Approved by</dt>
              <dd className="mt-0.5 font-medium text-ink">{userName(receipt.approvedBy)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">When</dt>
              <dd className="mt-0.5 text-ink">{humanTimestamp(receipt.appliedAt)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Updates saved</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">{receipt.changes.length}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="border border-rule bg-paper">
        <div className="border-b border-rule bg-[#F6F8F5] px-5 py-3 font-mono text-[11px] uppercase text-muted">
          Updated tasks ({(receipt?.changes ?? proposal.items).length})
        </div>
        <div role="region" aria-label="Approval details" tabIndex={0} className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead className="border-b border-rule font-mono text-[11px] uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Task</th>
                <th className="px-5 py-3">What changed</th>
                <th className="px-5 py-3">Before</th>
                <th className="px-5 py-3">After</th>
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
                  <td className="px-5 py-3 text-[13px] text-muted">{humanFieldName(ch.field)}</td>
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
          <div className="font-mono text-[11px] uppercase text-muted">Why this was suggested</div>
          <p className="mt-2 text-[15px] text-ink">“{proposal.sourceQuote}”</p>
          <div className="mt-3">
            <Link
              href={`/w/${workspaceId}/projects/${proposal.projectId}/discussion`}
              className="font-mono text-[12px] uppercase text-impact underline underline-offset-4"
            >
              View original discussion →
            </Link>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-4">
        <Link
          href={`/w/${workspaceId}/settings/audit`}
          className="font-mono text-[12px] uppercase text-ink underline underline-offset-4"
        >
          View activity history →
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
