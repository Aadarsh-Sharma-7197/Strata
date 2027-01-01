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
import { humanProposalStatus, humanTimestamp, humanizeError } from "@/lib/ux-copy";
import { AskAssistantButton } from "@/components/assistant-provider";

export function ImpactReviewClient({
  workspaceId,
  projectId,
  projectName = "project",
  scenarios,
  initialProposal,
  initialReceipt,
  canApprove,
  users,
}: {
  workspaceId: string;
  projectId: string;
  projectName?: string;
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

  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Team member";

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
        setError(humanizeError(data?.error?.message, "We couldn't apply these changes. Please refresh and try again.", res.status));
        return;
      }
      setReceipt(data.receipt as ExecutionReceipt);
      setProposal({
        ...proposal,
        status: "applied",
        approvedBy: (data.receipt as ExecutionReceipt).approvedBy,
      });
      setNotice("Changes applied. Your project deadlines and history have been updated.");
    } catch (err) {
      setError(humanizeError(err, "We couldn't apply these changes. Check your connection and try again."));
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
        body: JSON.stringify({ reason: "Kept original deadlines pending further confirmation." }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't dismiss these changes. Please try again.", res.status));
        return;
      }
      setProposal(data.proposal as Proposal);
      setNotice("Suggested changes were not applied. Your original deadlines stay as they are.");
    } catch (err) {
      setError(humanizeError(err, "We couldn't save your choice. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/w/${workspaceId}/projects/${projectId}`}
          className="inline-block font-mono text-[12px] uppercase tracking-[0.04em] text-muted hover:text-ink"
        >
          ← Back to {projectName}
        </Link>
        <AskAssistantButton prompt="Why was this change suggested and what happens if I approve?" label="Explain these changes" />
      </div>

      {/* Signature 5-Layer Interactive Visualization */}
      <ReleaseReview
        scenarios={scenarios}
        defaultScenarioId="reported"
        onScenarioChange={setScenarioId}
        initialLayer="impact"
        sourceHref={`/w/${workspaceId}/projects/${projectId}/discussion`}
        footerDisclosure="Dates are calculated automatically from connected tasks. Deadlines only change after a project lead approves below."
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
                Suggested deadline updates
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
              label={humanProposalStatus(proposal.status)}
            />
          </div>

          <div role="region" aria-label="Proposed date changes" tabIndex={0} className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-rule font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-5 py-3">Owner</th>
                  <th className="px-5 py-3">Original deadline</th>
                  <th className="px-5 py-3">Suggested deadline</th>
                  <th className="px-5 py-3">Why it moved</th>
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
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px] font-medium tabular-nums text-impact">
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
                Unaffected tasks:
              </strong>{" "}
              {proposal.unchangedLabels.join(" · ")}
            </div>
          ) : null}

          {/* Action Bar (Stationary Lead-only Approval) */}
          {proposal.status === "awaiting_review" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-5 py-4">
              <div className="text-[13px] text-muted">
                {canApprove
                  ? "Nothing changes until you apply. Original dates are kept in history."
                  : "View only. Only project leads can apply these deadline changes."}
              </div>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton disabled={!canApprove || busy} onClick={reject}>
                  Reject changes
                </SecondaryButton>
                <PrimaryButton disabled={!canApprove || busy} onClick={approve}>
                  {busy
                    ? "Applying…"
                    : `Apply ${proposal.items.length} date change${proposal.items.length === 1 ? "" : "s"}`}
                </PrimaryButton>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Change Summary */}
      {receipt ? (
        <section className="border border-work-side/50 bg-work-tint/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[18px] font-medium text-ink">Changes applied</h3>
            <StatusPill tone="work" label="Saved" />
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Approved by</dt>
              <dd className="font-medium text-ink">{userName(receipt.approvedBy)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">When</dt>
              <dd className="text-ink">{humanTimestamp(receipt.appliedAt)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-muted">Updated tasks</dt>
              <dd className="font-mono tabular-nums text-ink">
                {receipt.changes.length} date{receipt.changes.length === 1 ? "" : "s"}
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <Link
              href={`/w/${workspaceId}/settings/audit`}
              className="font-mono text-[12px] uppercase tracking-[0.04em] text-ink underline underline-offset-4"
            >
              View activity history →
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
