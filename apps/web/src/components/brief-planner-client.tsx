"use client";

import React, { useState } from "react";
import type { PlanDraftOutput } from "@strata/ai";
import { GUEST_CHECKOUT_BRIEF } from "@strata/fixtures";
import { ProgressActionButton, StatusPill, SuccessNotice } from "@strata/ui";
import { humanizeError } from "@/lib/ux-copy";

export function BriefPlannerClient({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string;
}) {
  const [briefText, setBriefText] = useState(GUEST_CHECKOUT_BRIEF);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<PlanDraftOutput | null>(null);
  const [dupChoices, setDupChoices] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [committedNote, setCommittedNote] = useState<string | null>(null);

  const runDraft = async () => {
    setLoading(true);
    setError(null);
    setCommittedNote(null);
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspaceId}/projects/${projectId}/plan-drafts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ briefText, sourceRevision: 1 }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't build a draft plan. Please try again.", res.status));
        return;
      }
      setDraft(data.draft as PlanDraftOutput);
    } catch (err) {
      setError(humanizeError(err, "We couldn't reach the planner. Check your connection and try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {committedNote ? <SuccessNotice title={committedNote} /> : null}
      {error ? (
        <div role="alert" className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk">
          {error}
        </div>
      ) : null}

      {/* 40/60 Source & Draft Split (07-screens.md) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="flex flex-col gap-3 border border-rule bg-paper p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              Your project brief
            </span>
            <span className="font-mono text-[11px] text-muted">
              {briefText.trim().split(/\s+/).filter(Boolean).length} words
            </span>
          </div>
          <textarea
            aria-label="Product launch brief"
            disabled={loading}
            value={briefText}
            onChange={(e) => {
              setBriefText(e.target.value);
              setDraft(null);
              setCommittedNote(null);
              setAnswers({});
              setDupChoices({});
            }}
            rows={10}
            className="w-full border border-outline bg-paper p-3 text-[14px] leading-relaxed text-ink"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ProgressActionButton
              idleLabel="Draft plan"
              loading={loading}
              stageLabel="Reading your brief…"
              onClick={runDraft}
            />
            <StatusPill tone="evidence" label="Sample plan" />
          </div>
          <p className="text-[12px] text-muted">
            The pre-filled Guest Checkout brief shows an example plan. For any other brief, you can
            review the draft and adjust tasks yourself.
          </p>
        </section>

        <section className="border border-rule bg-paper p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              Suggested plan & questions
            </span>
            {draft ? (
              <StatusPill
                tone={draft.isFixtureReplay ? "brief" : "neutral"}
                label={draft.isFixtureReplay ? "Sample plan" : draft.modelLabel}
              />
            ) : null}
          </div>

          {!draft ? (
            <p className="py-10 text-[14px] text-muted">
              Click <strong>Draft plan</strong> to extract tasks, dependencies, possible duplicates,
              and unresolved questions from the source brief.
            </p>
          ) : (
            <div className="mt-4 space-y-5">
              {draft.warnings.length > 0 ? (
                <div className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk">
                  {draft.warnings.join(" ")}
                </div>
              ) : null}

              {/* Open Questions */}
              {draft.openQuestions.length > 0 ? (
                <div className="space-y-2 border border-evidence-side/40 bg-evidence-tint p-4">
                  <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-ink">
                    Open questions ({draft.openQuestions.length}) — please confirm
                  </div>
                  {draft.openQuestions.map((oq) => (
                    <div key={oq.id} className="border-t border-evidence-side/20 pt-2">
                      <p className="text-[14px] font-medium text-ink">{oq.question}</p>
                      <p className="mt-0.5 text-[12px] text-muted">From your brief: “{oq.evidenceQuote}”</p>
                      <input
                        value={answers[oq.id] ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [oq.id]: e.target.value }))
                        }
                        placeholder="Record explicit decision (e.g. Mina owns rollback Mar 9 / Out of scope)"
                        className="mt-2 min-h-[38px] w-full border border-outline bg-paper px-3 text-[13px] text-ink"
                      />
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Duplicate Candidates */}
              {draft.duplicateCandidates.length > 0 ? (
                <div className="space-y-2 border border-impact/30 bg-impact-tint p-4">
                  <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-impact">
                    Possible duplicate detected ({draft.duplicateCandidates.length})
                  </div>
                  {draft.duplicateCandidates.map((dup) => (
                    <div
                      key={dup.existingTaskId}
                      className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="text-[14px] font-medium text-ink">
                          {dup.existingTaskKey} · {dup.existingTitle}
                        </div>
                        <p className="text-[12px] text-muted">{dup.similarityReason}</p>
                      </div>
                      <select
                        aria-label={`Duplicate resolution for ${dup.existingTaskKey}`}
                        value={dupChoices[dup.existingTaskId] ?? dup.recommendedAction}
                        onChange={(e) =>
                          setDupChoices((prev) => ({
                            ...prev,
                            [dup.existingTaskId]: e.target.value,
                          }))
                        }
                        className="border border-outline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink"
                      >
                        <option value="reuse_existing">Reuse existing</option>
                        <option value="link_related">Link related</option>
                        <option value="keep_separate">Keep separate</option>
                      </select>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Proposed Tasks */}
              {draft.tasks.length > 0 ? (
                <div className="divide-y divide-rule border border-rule">
                  {draft.tasks.map((t) => (
                    <div key={t.tempKey} className="p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[14px] font-medium text-ink">
                          <span className="mr-1.5 font-mono text-[11px] text-muted">
                            {t.tempKey}
                          </span>
                          {t.title}
                        </span>
                        <span className="font-mono text-[11px] text-muted">
                          {t.ownerHint ?? "Owner unresolved"} ·{" "}
                          {t.targetFinish ?? (t.durationDays ? `${t.durationDays}d` : "Est. open")}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-muted">From your brief: “{t.evidenceQuote}”</p>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="flex justify-end border-t border-rule pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const file = new Blob(
                      [
                        JSON.stringify(
                          {
                            briefText,
                            answers,
                            tasks: draft.tasks,
                            duplicates: draft.duplicateCandidates.map((d) => ({
                              task: d.existingTaskKey,
                              choice: dupChoices[d.existingTaskId] ?? d.recommendedAction,
                            })),
                          },
                          null,
                          2,
                        ),
                      ],
                      { type: "application/json" },
                    );
                    const url = URL.createObjectURL(file),
                      link = document.createElement("a");
                    link.href = url;
                    link.download = "strata-review.json";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1500);
                    setCommittedNote("Review export requested. No project changes were applied.");
                  }}
                  className="inline-flex min-h-[44px] items-center bg-ink px-5 text-[14px] font-medium text-white hover:bg-[#1C2623]"
                >
                  Export review choices ↓
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
