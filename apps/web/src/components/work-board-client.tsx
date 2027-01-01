"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { Task, User } from "@strata/contracts";
import { formatShortDate } from "@strata/domain";
import { PrimaryButton, StatusPill, TabPillGlide } from "@strata/ui";
import { humanTaskStatus, humanizeError } from "@/lib/ux-copy";

export function WorkBoardClient({
  workspaceId,
  projectId,
  initialTasks,
  users,
}: {
  workspaceId: string;
  projectId: string;
  initialTasks: Task[];
  users: User[];
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [view, setView] = useState<"list" | "board">("list");
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Unassigned";

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), idempotencyKey: `ui-${Date.now()}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't add this task. Please try again.", res.status));
        return;
      }
      setTasks((prev) => [...prev, data.task as Task]);
      setNewTitle("");
      setStatusMsg(`Added "${(data.task as Task).title}".`);
    } catch (err) {
      setError(humanizeError(err, "We couldn't add this task. Check your connection and try again."));
    } finally {
      setCreating(false);
    }
  };

  const updateStatus = async (task: Task, nextStatus: Task["status"]) => {
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: task.version, patch: { status: nextStatus } }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't update this task. Please try again.", res.status));
        return;
      }
      setTasks((prev) => prev.map((t) => (t.id === task.id ? (data.task as Task) : t)));
      setStatusMsg(`Moved "${task.title}" to ${humanTaskStatus(nextStatus)}.`);
    } catch (err) {
      setError(humanizeError(err, "We couldn't save the new status. Please try again."));
    }
  };

  const groups: { key: Task["status"]; label: string }[] = [
    { key: "planned", label: "Planned" },
    { key: "in_progress", label: "In progress" },
    { key: "in_review", label: "In review" },
    { key: "done", label: "Done" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabPillGlide
          ariaLabel="Work view mode"
          value={view}
          onChange={setView}
          items={[
            { value: "list", label: "List" },
            { value: "board", label: "Board" },
          ]}
        />

        <form onSubmit={createTask} className="flex flex-wrap items-center gap-2">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Quick add task…"
            aria-label="New task title"
            className="min-h-[42px] w-[220px] border border-outline bg-paper px-3 text-[14px] text-ink placeholder:text-muted"
          />
          <PrimaryButton type="submit" disabled={creating || !newTitle.trim()}>
            {creating ? "Adding…" : "Add task"}
          </PrimaryButton>
        </form>
      </div>

      {error ? (
        <div role="alert" className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk">
          {error}
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="border border-work-side/40 bg-work-tint px-3 py-2 text-[13px] text-ink">
          {statusMsg}
        </div>
      ) : null}

      {view === "list" ? (
        <div role="region" aria-label="Project tasks" tabIndex={0} className="overflow-x-auto border border-rule bg-paper">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead className="border-b border-rule bg-[#F6F8F5] font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              <tr>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Effort</th>
                <th className="px-4 py-3">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-[#F3F7F2]">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] text-muted">
                    {t.taskKey}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/w/${workspaceId}/projects/${projectId}/work/${t.id}`}
                      className="font-medium text-impact inline-flex items-center gap-2 after:content-['→']"
                    >
                      {t.title}
                    </Link>
                    {t.blockedReason ? (
                      <div className="mt-1">
                        <StatusPill tone="risk" label={`Blocked: ${t.blockedReason}`} />
                      </div>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{userName(t.ownerId)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <select
                      aria-label={`Status for ${t.title}`}
                      value={t.status}
                      onChange={(e) => updateStatus(t, e.target.value as Task["status"])}
                      className="border border-rule bg-paper px-2 py-1 text-[12px] text-ink"
                    >
                      <option value="planned">Planned</option>
                      <option value="in_progress">In progress</option>
                      <option value="in_review">In review</option>
                      <option value="done">Done</option>
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] tabular-nums text-muted">
                    {t.isMilestone ? "Milestone" : t.durationDays !== null ? `${t.durationDays}d` : "Not set"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] tabular-nums text-ink">
                    {formatShortDate(t.committedFinish)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {groups.map((g) => {
            const items = tasks.filter((t) => t.status === g.key);
            return (
              <section key={g.key} className="border border-rule bg-[#F6F8F5] p-3">
                <div className="mb-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
                  <span>{g.label}</span>
                  <span>{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => (
                    <div key={t.id} className="border border-rule bg-paper p-3">
                      <div className="font-mono text-[11px] text-muted">{t.taskKey}</div>
                      <Link
                        href={`/w/${workspaceId}/projects/${projectId}/work/${t.id}`}
                        className="mt-1 block text-[14px] font-medium text-impact inline-flex items-center gap-2 after:content-['→']"
                      >
                        {t.title}
                      </Link>
                      <div className="mt-2 flex items-center justify-between text-[12px] text-muted">
                        <span>{userName(t.ownerId)}</span>
                        <span className="font-mono tabular-nums">{formatShortDate(t.committedFinish)}</span>
                      </div>
                      <select
                        aria-label={`Move ${t.taskKey} to column`}
                        value={t.status}
                        onChange={(e) => updateStatus(t, e.target.value as Task["status"])}
                        className="mt-2 w-full border border-rule bg-paper px-2 py-1 font-mono text-[10px] uppercase text-ink"
                      >
                        {groups.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            Move → {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
