"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, MessageSquare, Plus, RotateCcw, Search, ShieldCheck, TriangleAlert } from "lucide-react";
import { computeForecast, formatShortDate } from "@strata/domain";
import { buildSeedDataset, GUEST_CHECKOUT_PROJECT_ID, MINA_DELAY_MESSAGE } from "@strata/fixtures";
import { StatusPill } from "@strata/ui";

const CHAPTERS = [
  { id: 0, label: "Overview", color: "#C4FF32", title: "One workspace, connected." },
  { id: 1, label: "Tasks", color: "#20E8A2", title: "Add & move real sample tasks." },
  { id: 2, label: "Chat Delay", color: "#FFCC21", title: "Post a delay in team chat." },
  { id: 3, label: "Impact", color: "#3869FA", title: "See what shifts — automatically." },
  { id: 4, label: "Approve", color: "#7117CF", title: "Review & approve exact dates." },
  { id: 5, label: "Ask AI", color: "#C4FF32", title: "Ask why the launch moved." },
] as const;

type SandboxTask = {
  id: string;
  key: string;
  title: string;
  owner: string;
  status: "To do" | "In progress" | "Done";
};

export function PublicTourSandbox() {
  const seed = useMemo(() => buildSeedDataset(false), []);
  const project = useMemo(
    () => seed.projects.find((p) => p.id === GUEST_CHECKOUT_PROJECT_ID)!,
    [seed],
  );
  const baseTasks = useMemo(
    () => seed.tasks.filter((t) => t.projectId === GUEST_CHECKOUT_PROJECT_ID),
    [seed],
  );
  const edges = useMemo(
    () => seed.dependencies.filter((d) => d.projectId === GUEST_CHECKOUT_PROJECT_ID),
    [seed],
  );

  const [step, setStep] = useState(0);
  const [boardTasks, setBoardTasks] = useState<SandboxTask[]>([
    { id: "t1", key: "GC-101", title: "API handoff", owner: "Mina", status: "In progress" },
    { id: "t2", key: "GC-102", title: "UI integration", owner: "Jon", status: "To do" },
    { id: "t3", key: "GC-103", title: "Regression (mobile Safari)", owner: "Pri", status: "To do" },
  ]);
  const [newTitle, setNewTitle] = useState("");
  const [delayDate, setDelayDate] = useState<"2027-03-08" | "2027-03-09" | "2027-03-10">("2027-03-09");
  const [postedDelay, setPostedDelay] = useState(false);
  const [approved, setApproved] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Genuine @strata/domain calculation — zero hardcoded output dates!
  const forecast = useMemo(
    () =>
      computeForecast({
        project,
        tasks: baseTasks,
        edges,
        constraints: postedDelay
          ? [{ taskId: "task-gc-api", earliestFinishDate: delayDate, reason: "Partner sandbox delay" }]
          : [],
        asOfDate: "2027-03-02",
        isHypothetical: !approved,
      }),
    [project, baseTasks, edges, postedDelay, delayDate, approved],
  );

  const chapter = CHAPTERS[step]!;

  const resetSandbox = () => {
    setStep(0);
    setBoardTasks([
      { id: "t1", key: "GC-101", title: "API handoff", owner: "Mina", status: "In progress" },
      { id: "t2", key: "GC-102", title: "UI integration", owner: "Jon", status: "To do" },
      { id: "t3", key: "GC-103", title: "Regression (mobile Safari)", owner: "Pri", status: "To do" },
    ]);
    setNewTitle("");
    setDelayDate("2027-03-09");
    setPostedDelay(false);
    setApproved(false);
    setSearchQuery("");
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBoardTasks((prev) => [
      ...prev,
      {
        id: `tmp-${Date.now()}`,
        key: `GC-10${prev.length + 4}`,
        title: newTitle.trim(),
        owner: "You",
        status: "To do",
      },
    ]);
    setNewTitle("");
  };

  const cycleStatus = (id: string) => {
    const order: SandboxTask["status"][] = ["To do", "In progress", "Done"];
    setBoardTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: order[(order.indexOf(t.status) + 1) % order.length]! } : t,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-[3%] py-10">
      {/* Honest isolated banner */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-rule bg-[#F4F7F3] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="evidence" label="Interactive tour · Sample workspace" />
          <span className="text-[13px] text-muted">
            Safe isolated sandbox — nothing you do here affects real accounts.
          </span>
        </div>
        <button
          type="button"
          onClick={resetSandbox}
          className="inline-flex min-h-[34px] items-center gap-1.5 border border-outline bg-paper px-3 font-mono text-[11px] uppercase text-ink hover:bg-[#EEF3EC]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset tour
        </button>
      </div>

      {/* Chapter navigation strip */}
      <div className="mb-6 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {CHAPTERS.map((ch, idx) => {
          const active = idx === step;
          const done = idx < step;
          return (
            <button
              key={ch.id}
              type="button"
              aria-pressed={active}
              onClick={() => setStep(idx)}
              className={`flex min-h-[48px] flex-col items-start justify-center border px-3 py-2 text-left transition-colors ${
                active
                  ? "border-ink bg-ink text-white"
                  : done
                    ? "border-rule bg-[#EEF4EE] text-ink"
                    : "border-rule bg-paper text-muted hover:border-outline hover:text-ink"
              }`}
            >
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.045em]">
                <span className="h-2 w-2" style={{ backgroundColor: active ? ch.color : done ? "#20E8A2" : "#D6DFD9" }} />
                0{idx + 1}
              </span>
              <span className="mt-0.5 text-[13px] font-medium">{ch.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main interactive stage */}
      <div className="border border-ink bg-paper">
        <div className="h-1 w-full bg-rule">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${Math.round(((step + 1) / CHAPTERS.length) * 100)}%`,
              backgroundColor: chapter.color,
            }}
          />
        </div>

        <div className="p-6 sm:p-8">
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Chapter 0{step + 1} / 06 · {chapter.label}
          </span>
          <h1 className="mt-2 text-[clamp(28px,3.6vw,44px)] font-normal tracking-[-0.04em] text-ink">
            {chapter.title}
          </h1>

          {/* Step 0: Overview */}
          {step === 0 ? (
            <div className="mt-6 space-y-5">
              <p className="max-w-[65ch] text-[16px] leading-relaxed text-muted">
                Instead of scattering work across separate chat, doc, and ticket apps, Strata connects everything in one chain:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {[
                  ["01", "Brief & Tasks", "#C4FF32"],
                  ["02", "Team Chat", "#20E8A2"],
                  ["03", "Risk Detection", "#FFCC21"],
                  ["04", "Human Approval", "#7117CF"],
                  ["05", "Search History", "#3869FA"],
                ].map(([num, label, color]) => (
                  <div key={num} className="border border-rule bg-[#F6F8F5] p-4">
                    <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: color }} />
                    <div className="mt-2 font-mono text-[11px] text-muted">{num}</div>
                    <div className="mt-0.5 text-[15px] font-medium text-ink">{label}</div>
                  </div>
                ))}
              </div>
              <p className="text-[14px] text-muted">
                Click <strong>Next step</strong> below to try creating a task, posting a delay, seeing the real schedule recalculate, and approving the update.
              </p>
            </div>
          ) : null}

          {/* Step 1: Interactive Tasks */}
          {step === 1 ? (
            <div className="mt-6 space-y-4">
              <p className="text-[15px] text-muted">
                Try adding a sample task or clicking any card&apos;s status button to move it across columns.
              </p>
              <form onSubmit={addTask} className="flex flex-wrap gap-2">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Add a temporary task (e.g. Review copy)"
                  className="min-h-[42px] flex-1 min-w-[220px] border border-outline bg-paper px-3 text-[14px]"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1.5 bg-ink px-4 text-[14px] font-medium text-white hover:bg-[#1C2623]"
                >
                  <Plus className="h-4 w-4" /> Add task
                </button>
              </form>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {(["To do", "In progress", "Done"] as const).map((col) => (
                  <div key={col} className="border border-rule bg-[#F6F8F5] p-3">
                    <div className="mb-2 font-mono text-[11px] uppercase text-muted">{col}</div>
                    <div className="space-y-2">
                      {boardTasks
                        .filter((t) => t.status === col)
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => cycleStatus(t.id)}
                            className="block w-full border border-rule bg-paper p-3 text-left hover:border-ink"
                          >
                            <div className="font-mono text-[10px] text-muted">{t.key} · {t.owner}</div>
                            <div className="mt-0.5 text-[14px] font-medium text-ink">{t.title}</div>
                            <div className="mt-1 font-mono text-[10px] uppercase text-impact">
                              Click to move →
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Step 2: Chat Delay */}
          {step === 2 ? (
            <div className="mt-6 space-y-4">
              <p className="text-[15px] text-muted">
                Choose a new expected handoff date for <strong>GC-101 · API handoff</strong> (originally due Wed Mar 3) and post Mina&apos;s update.
              </p>
              <div className="flex flex-wrap gap-2">
                {(["2027-03-08", "2027-03-09", "2027-03-10"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={delayDate === d}
                    onClick={() => {
                      setDelayDate(d);
                      setApproved(false);
                    }}
                    className={`min-h-[40px] border px-3.5 font-mono text-[12px] ${
                      delayDate === d ? "border-ink bg-brief text-ink" : "border-outline bg-paper text-ink"
                    }`}
                  >
                    {formatShortDate(d)}
                  </button>
                ))}
              </div>
              <div className="border border-rule bg-[#F6F8F5] p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Mina Patel · GC-101 · API handoff
                </div>
                <p className="mt-2 text-[15px] text-ink">
                  “{delayDate === "2027-03-09"
                    ? MINA_DELAY_MESSAGE
                    : `Checkout API won't be ready Wednesday. Earliest handoff is ${formatShortDate(delayDate)}.`}”
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPostedDelay(true);
                    setStep(3);
                  }}
                  className="mt-4 inline-flex min-h-[42px] items-center gap-2 bg-ink px-4 text-[14px] font-medium text-white hover:bg-[#1C2623]"
                >
                  Post update & see impact →
                </button>
              </div>
            </div>
          ) : null}

          {/* Step 3: Live @strata/domain Impact */}
          {step === 3 ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 border border-risk/30 bg-risk-tint p-4 text-risk">
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <div className="text-[15px] font-medium">{forecast.headline}</div>
                  <p className="mt-0.5 text-[13px] text-ink/80">{forecast.supportingText}</p>
                </div>
              </div>
              <div className="divide-y divide-rule border border-rule">
                {forecast.rows.map((r) => (
                  <div key={r.taskId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14px]">
                    <span>
                      <span className="mr-2 font-mono text-[11px] text-muted">{r.taskKey}</span>
                      <span className="font-medium text-ink">{r.title}</span>
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[12px] tabular-nums">
                      <span className="text-muted line-through">{formatShortDate(r.committedFinish)}</span>
                      <span className={r.affected ? "font-medium text-risk" : "text-[#009569]"}>
                        {formatShortDate(r.forecastFinish)}
                      </span>
                      <StatusPill
                        tone={r.affected ? "impact" : "work"}
                        label={r.affected ? "Shifted" : "Safe"}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[13px] text-muted">
                Notice how <strong>Marketing copy</strong> and <strong>Rollback notes</strong> stay unchanged. Calculated live by <code className="font-mono text-[12px]">@strata/domain</code>.
              </p>
            </div>
          ) : null}

          {/* Step 4: Human Approval */}
          {step === 4 ? (
            <div className="mt-6 space-y-4">
              <p className="text-[15px] text-muted">
                Strata never silently edits your team&apos;s deadlines. Review the exact proposed changes and approve them explicitly.
              </p>
              <div className="border border-ink p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase text-muted">
                    <ShieldCheck className="h-4 w-4 text-decision" />
                    Suggested changes ({forecast.proposedChanges.length})
                  </span>
                  <StatusPill tone={approved ? "work" : "decision"} label={approved ? "Approved (demo)" : "Pending review"} />
                </div>
                {approved ? (
                  <div className="mt-4 flex items-center gap-2 bg-work-tint p-3 text-[14px] text-ink">
                    <CheckCircle2 className="h-4 w-4 text-[#009569]" />
                    Approved in this sandbox! Release moved to {formatShortDate(forecast.earliestReleaseFinish)}.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPostedDelay(true);
                      setApproved(true);
                    }}
                    className="mt-4 inline-flex min-h-[42px] items-center bg-ink px-5 text-[14px] font-medium text-white hover:bg-[#1C2623]"
                  >
                    Approve {forecast.proposedChanges.length || 4} date changes
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {/* Step 5: Ask AI / Search History */}
          {step === 5 ? (
            <div className="mt-6 space-y-4">
              <p className="text-[15px] text-muted">
                Later, anyone on the team can ask why the launch moved — Strata points back to the exact message and approval record.
              </p>
              <div className="flex items-center gap-2 border border-outline px-3">
                <Search className="h-4 w-4 text-muted" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Why did the launch date change?"
                  className="min-h-[44px] w-full bg-transparent text-[14px] focus:outline-none"
                />
              </div>
              <div className="border-l-4 border-impact bg-impact-tint p-4">
                <div className="font-mono text-[10px] uppercase text-impact">
                  Example cited answer · Sample workspace
                </div>
                <p className="mt-1.5 text-[14px] text-ink">
                  {postedDelay
                    ? `Guest Checkout moved to ${formatShortDate(forecast.earliestReleaseFinish)} because API handoff slipped to ${formatShortDate(delayDate)}. ${approved ? "The revised dates were approved by the owner." : "The change is awaiting owner approval."} Copy and rollback notes stayed unchanged.`
                    : "Post a delay in Chapter 03 to see how Strata links the answer to the exact update and schedule calculation."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/signup"
                  className="inline-flex min-h-[44px] items-center bg-ink px-5 text-[14px] font-medium text-white hover:bg-[#1C2623]"
                >
                  Create your own workspace →
                </Link>
                <Link
                  href="/demo"
                  className="inline-flex min-h-[44px] items-center border border-outline px-5 text-[14px] font-medium text-ink hover:bg-[#EEF3EC]"
                >
                  Explore 5-layer forecast
                </Link>
              </div>
            </div>
          ) : null}

          {/* Footer Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-rule pt-4">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-rule px-4 text-[13px] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(CHAPTERS.length - 1, s + 1))}
              disabled={step === CHAPTERS.length - 1}
              className="inline-flex min-h-[40px] items-center gap-1.5 bg-ink px-4 text-[13px] font-medium text-white hover:bg-[#1C2623] disabled:opacity-40"
            >
              Next step
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
