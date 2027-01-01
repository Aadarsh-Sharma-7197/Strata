"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import type { DependencyEdge, ForecastResult, LocalDate, Task, User } from "@strata/contracts";
import { formatShortDate, isWorkingDay, listDatesInRange } from "@strata/domain";
import { PrimaryButton, StatusPill } from "@strata/ui";
import { humanizeError } from "@/lib/ux-copy";

export function TimelineClient({
  workspaceId,
  projectId,
  tasks,
  users,
  initialEdges,
  forecast,
  calendar,
}: {
  workspaceId: string;
  projectId: string;
  tasks: Task[];
  users: User[];
  initialEdges: DependencyEdge[];
  forecast: ForecastResult;
  calendar: { timezone: string; workdays: number[]; holidays: LocalDate[]; version: number };
}) {
  const router = useRouter();
  const [edges, setEdges] = useState(initialEdges);
  const [predId, setPredId] = useState(tasks[0]?.id ?? "");
  const [succId, setSuccId] = useState(tasks[1]?.id ?? "");
  const [filterAffected, setFilterAffected] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const days = listDatesInRange("2027-03-01", "2027-03-16");
  const visibleRows = filterAffected ? forecast.rows.filter((r) => r.affected) : forecast.rows;

  const addPredecessor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspaceId}/projects/${projectId}/dependencies`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            predecessorId: predId,
            successorId: succId,
            type: "finish_to_start",
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't connect these tasks. Make sure they don't depend on each other in a loop.", res.status));
        return;
      }
      setEdges((prev) => [...prev, data.dependency as DependencyEdge]);
      router.refresh();
      setMessage("Tasks connected. Future schedule checks will follow this order.");
    } catch (err) {
      setError(humanizeError(err, "We couldn't save this connection. Please try again."));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.04em] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 border border-dashed border-ink bg-paper" /> Original
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 bg-impact" /> Expected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="strata-hatch inline-block h-3 w-5" /> Past deadline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 bg-[#E9EEEA]" /> Weekend
          </span>
        </div>

        <button
          type="button"
          aria-pressed={filterAffected}
          onClick={() => setFilterAffected((v) => !v)}
          className={`min-h-[38px] border px-3 font-mono text-[11px] uppercase tracking-[0.04em] ${
            filterAffected ? "border-ink bg-brief text-ink" : "border-outline bg-paper text-ink"
          }`}
        >
          {filterAffected ? "Showing affected tasks only" : "Show affected tasks"}
        </button>
      </div>

      {/* Horizontal Scrollable Grid with Frozen Title/Owner Column */}
      <div role="region" aria-label="Timeline" tabIndex={0} className="overflow-x-auto border border-rule bg-paper">
        <div className="min-w-[920px]">
          <div className="grid grid-cols-[148px_repeat(16,minmax(40px,1fr))] md:grid-cols-[260px_repeat(16,minmax(40px,1fr))] border-b border-rule bg-[#F6F8F5] font-mono text-[10px] uppercase text-muted">
            <div className="sticky left-0 z-10 border-r border-rule bg-[#F6F8F5] px-3 py-2.5">
              Task & owner
            </div>
            {days.map((d) => {
              const work = isWorkingDay(d, calendar);
              const isToday = d === "2027-03-02";
              return (
                <div
                  key={d}
                  className={`border-r border-rule/60 px-1 py-2 text-center tabular-nums ${
                    !work ? "bg-[#E7ECE8]" : isToday ? "bg-brief/50 font-medium text-ink" : ""
                  }`}
                >
                  <div>{d.slice(8)}</div>
                </div>
              );
            })}
          </div>

          {visibleRows.map((row, index) => {
            const owner = users.find((u) => u.id === row.ownerId)?.name ?? "—";
            return (
              <div
                key={row.taskId}
                style={{
                  animation:
                    "strata-enter-up .36s var(--ease-panel) " +
                    Math.min(300, index * 50) +
                    "ms both",
                }}
                className="grid grid-cols-[148px_repeat(16,minmax(40px,1fr))] md:grid-cols-[260px_repeat(16,minmax(40px,1fr))] border-b border-rule last:border-b-0"
              >
                <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-rule bg-paper px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="break-words text-[13px] font-medium text-ink">
                      <span className="mr-1.5 font-mono text-[11px] text-muted">{row.taskKey}</span>
                      {row.title}
                    </span>
                    {!row.affected ? <StatusPill tone="work" label="On track" /> : null}
                  </div>
                  <div className="text-[12px] text-muted">{owner}</div>
                  <div className="text-[12px] text-ink">Original {row.committedFinish ? formatShortDate(row.committedFinish) : "Unscheduled"} · Expected {row.forecastFinish ? formatShortDate(row.forecastFinish) : "Unscheduled"}</div>
                </div>

                {days.map((d) => {
                  const work = isWorkingDay(d, calendar);
                  const inBase =
                    row.committedStart && row.committedFinish
                      ? d >= row.committedStart && d <= row.committedFinish
                      : d === row.committedFinish;
                  const inFc =
                    row.forecastStart && row.forecastFinish
                      ? d >= row.forecastStart && d <= row.forecastFinish
                      : d === row.forecastFinish;
                  const isLateDay =
                    row.isMilestone && row.forecastFinish === d && d > forecast.targetReleaseDate;

                  return (
                    <div
                      key={d}
                      className={`relative flex items-center justify-center border-r border-rule/40 py-2 ${
                        !work ? "bg-[#EEF2EF]" : d === "2027-03-02" ? "bg-brief/20" : ""
                      }`}
                    >
                      {inBase ? (
                        <span
                          title={`Original deadline: ${formatShortDate(row.committedFinish)}`}
                          className={`absolute inset-x-0.5 top-2 h-3 border border-dashed border-ink bg-paper ${
                            row.isMilestone ? "mx-auto w-3 rotate-45" : ""
                          }`}
                        />
                      ) : null}
                      {inFc && work ? (
                        <span
                          title={`Expected deadline: ${formatShortDate(row.forecastFinish)}`}
                          className={`absolute inset-x-0.5 bottom-2 h-3 ${
                            isLateDay ? "strata-hatch" : row.affected ? "bg-impact" : "bg-work"
                          } ${row.isMilestone ? "mx-auto w-3 rotate-45" : ""}`}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Keyboard-Accessible Add Predecessor (with server cycle check!) */}
      <section className="border border-rule bg-paper p-5">
        <h2 className="text-[16px] font-medium text-ink">Connect tasks</h2>
        <p className="mt-1 text-[13px] text-muted">
          Choose which task must finish first. Strata checks that tasks don&apos;t depend on each other in a loop. ({edges.length} connection{edges.length === 1 ? "" : "s"} active.)
        </p>

        <form onSubmit={addPredecessor} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[12px] font-mono uppercase text-muted">
            Must finish first
            <select
              value={predId}
              onChange={(e) => setPredId(e.target.value)}
              className="min-h-[42px] border border-outline bg-paper px-3 font-sans text-[14px] text-ink"
            >
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taskKey} · {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-mono uppercase text-muted">
            Depends on it
            <select
              value={succId}
              onChange={(e) => setSuccId(e.target.value)}
              className="min-h-[42px] border border-outline bg-paper px-3 font-sans text-[14px] text-ink"
            >
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taskKey} · {t.title}
                </option>
              ))}
            </select>
          </label>
          <PrimaryButton type="submit">Connect tasks</PrimaryButton>
        </form>

        {error ? (
          <p
            role="alert"
            className="mt-3 border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk"
          >
            {error}
          </p>
        ) : null}
        {message ? (
          <p
            role="status"
            className="mt-3 border border-work-side/40 bg-work-tint p-3 text-[13px] text-ink"
          >
            {message}
          </p>
        ) : null}
      </section>
    </div>
  );
}
