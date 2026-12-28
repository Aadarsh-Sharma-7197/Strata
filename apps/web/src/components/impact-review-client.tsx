"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ExecutionReceipt, Proposal, User } from "@strata/contracts";
import { formatShortDate } from "@strata/domain";
import {
  PrimaryButton,
  ReleaseReview,
  SecondaryButton,
  StatusPill,
  SuccessNotice,
  type ReleaseReviewScenario,
} from "@strata/ui";

export function ImpactReviewClient({
  workspaceId,
  projectId,
  scenarios,
  initialProposal,
  initialReceipt,
  canApprove,
  users,
}: {
  workspaceId: string;
  projectId: string;
  scenarios: ReleaseReviewScenario[];
  initialProposal: Proposal | null;
  initialReceipt: ExecutionReceipt | null;
  canApprove: boolean;
  users: User[];
}) {
  const [proposal, setProposal] = useState<Proposal | null>(initialProposal);
  const [receipt, setReceipt] = useState<ExecutionReceipt | null>(initialReceipt);
  const [scenarioId, setScenarioId] = useState("reported");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? id ?? "—";

  const approve = async () => {
    if (!proposal || busy || scenarioId !== "reported") return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspaceId}/proposals/${proposal.id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            revision: proposal.revision,
            digest: proposal.digest,
            idempotencyKey: `approve-${proposal.id}-r${proposal.revision}`,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Approval rejected.");
        return;
      }
      setReceipt(data.receipt as ExecutionReceipt);
      setProposal({
        ...proposal,
        status: "applied",
        approvedBy: (data.receipt as ExecutionReceipt).approvedBy,
      });
      setNotice("Approved and committed atomically. Audit trail and decision register updated.");
    } catch {
      setError("Network error while approving proposal.");
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!proposal || busy || scenarioId !== "reported") return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/proposals/${proposal.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Kept March 12 target pending recovery estimate." }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not reject proposal.");
        return;
      }
      setProposal(data.proposal as Proposal);
      setNotice("Proposal rejected. Original March 12 baseline remains intact.");
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Link
        href={`/w/${workspaceId}/projects/${projectId}`}
        className="inline-block font-mono text-[12px] uppercase tracking-[0.04em] text-muted hover:text-ink"
      >
        ← Back to Guest Checkout
      </Link>

      {/* Signature 5-Layer Interactive Visualization */}
      <ReleaseReview
        scenarios={scenarios}
        defaultScenarioId="reported"
        onScenarioChange={setScenarioId}
        initialLayer="impact"
        sourceHref={`/w/${workspaceId}/projects/${projectId}/discussion`}
        footerDisclosure="Server-calculated schedule from @strata/domain. Committed dates only change after explicit lead approval below."
      />

      {error ? (
        <div role="alert" className="border border-risk/30 bg-risk-tint p-4 text-[14px] text-risk">
          {error}
        </div>
      ) : null}
      {notice ? <SuccessNotice title={notice} /> : null}

      {/* Exact Diff Table & Human Approval Boundary */}
      {scenarioId !== "reported" ? (
        <p className="border border-rule bg-evidence-tint p-4" role="status">
          This is a what-if preview. Return to the reported handoff to review any pending changes.
        </p>
      ) : proposal ? (
        <section id="approval-diff" className="border border-ink bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-[#F6F8F5] px-5 py-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
                Canonical change set · {proposal.digest} · rev {proposal.revision}
              </span>
              <h2 className="mt-0.5 text-[22px] font-medium text-ink">{proposal.title}</h2>
            </div>
            <StatusPill
              tone={
                proposal.status === "applied"
                  ? "work"
                  : proposal.status === "rejected"
                    ? "neutral"
                    : "decision"
              }
              label={proposal.status.replace("_", " ")}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-rule font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-5 py-3">Owner</th>
                  <th className="px-5 py-3">Current date</th>
                  <th className="px-5 py-3">Proposed date</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {proposal.items.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-ink">
                      <span className="mr-2 font-mono text-[12px] text-muted">{item.taskKey}</span>
                      {item.label}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-muted">
                      {userName(item.ownerId)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px] tabular-nums text-muted">
                      {formatShortDate(item.oldValue)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px] font-medium tabular-nums text-risk">
                      {formatShortDate(item.newValue)}
                    </td>
                    <td className="px-5 py-3 text-[13px] text-muted">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Unchanged Independent Tracks */}
          {proposal.unchangedLabels.length > 0 ? (
            <div className="border-t border-rule bg-work-tint/50 px-5 py-3 text-[13px] text-ink">
              <strong className="font-mono text-[11px] uppercase tracking-[0.04em] text-work-side">
                Unchanged tracks:
              </strong>{" "}
              {proposal.unchangedLabels.join(" · ")}
            </div>
          ) : null}

          {/* Action Bar (Stationary Lead-only Approval) */}
          {proposal.status === "awaiting_review" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-5 py-4">
              <div className="text-[13px] text-muted">
                {canApprove
                  ? "Explicit approval required. Baseline history is preserved."
                  : "Lead-only action. You can inspect the diff, or ask the project lead to review."}
              </div>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton disabled={!canApprove || busy} onClick={reject}>
                  Reject proposal
                </SecondaryButton>
                <PrimaryButton disabled={!canApprove || busy} onClick={approve}>
                  {busy
                    ? "Applying…"
                    : `Approve ${proposal.items.length} date change${proposal.items.length === 1 ? "" : "s"}`}
                </PrimaryButton>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Durable Execution Receipt */}
      {receipt ? (
        <section className="border border-work-side/50 bg-work-tint/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[18px] font-medium text-ink">Execution receipt</h3>
            <span className="font-mono text-[11px] uppercase text-work-side">{receipt.id}</span>
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Approved by</dt>
              <dd className="font-medium text-ink">{userName(receipt.approvedBy)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Operation ID</dt>
              <dd className="font-mono text-ink">{receipt.operationId}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Changes applied</dt>
              <dd className="font-mono tabular-nums text-ink">
                {receipt.changes.length} revisions
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <Link
              href={`/w/${workspaceId}/settings/audit`}
              className="font-mono text-[12px] uppercase tracking-[0.04em] text-ink underline underline-offset-4"
            >
              Inspect full audit trail →
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
