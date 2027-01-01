"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  GitBranch,
  History,
  ListChecks,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  AssistantActionPreview,
  AssistantBlock,
  AssistantSourceRef,
} from "@/lib/assistant-contracts";
import { humanTaskStatus, humanizeError } from "@/lib/ux-copy";

function SourceIcon({ kind }: { kind: AssistantSourceRef["kind"] }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-muted";
  switch (kind) {
    case "task":
      return <ListChecks className={cls} aria-hidden="true" />;
    case "project":
      return <FolderKanban className={cls} aria-hidden="true" />;
    case "document":
      return <FileText className={cls} aria-hidden="true" />;
    case "meeting":
      return <CalendarDays className={cls} aria-hidden="true" />;
    case "message":
      return <MessageSquare className={cls} aria-hidden="true" />;
    case "schedule":
      return <History className={cls} aria-hidden="true" />;
    default:
      return <Sparkles className={cls} aria-hidden="true" />;
  }
}

function ActionPreviewCard({
  workspaceId,
  initialAction,
  onExecuted,
}: {
  workspaceId: string;
  initialAction: AssistantActionPreview;
  onExecuted?: () => void;
}) {
  const [status, setStatus] = useState(initialAction.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState(initialAction.resultNote ?? "");
  const [resultHref, setResultHref] = useState(initialAction.resultHref);

  // Editable fields for create_task
  const [taskTitle, setTaskTitle] = useState(
    initialAction.kind === "create_task" ? initialAction.title : "",
  );
  const [taskOwnerId, setTaskOwnerId] = useState(
    initialAction.kind === "create_task" ? initialAction.ownerId ?? "" : "",
  );
  const [taskDue, setTaskDue] = useState(
    initialAction.kind === "create_task" ? initialAction.dueDate ?? "" : "",
  );
  const [editing, setEditing] = useState(false);

  // Editable deadline
  const [newDeadline, setNewDeadline] = useState(
    initialAction.kind === "update_task_deadline" ? initialAction.proposedDeadline : "",
  );

  // Editable checklist for meeting tasks
  const [meetingItems, setMeetingItems] = useState(
    initialAction.kind === "create_tasks_from_meeting" ? initialAction.items : [],
  );

  const execute = async () => {
    if (busy || status !== "pending") return;
    setBusy(true);
    setError(null);
    try {
      let payload: Record<string, unknown>;
      if (initialAction.kind === "create_task") {
        payload = {
          kind: "create_task",
          actionId: initialAction.actionId,
          projectId: initialAction.projectId,
          title: taskTitle.trim(),
          description: initialAction.description,
          ownerId: taskOwnerId || null,
          dueDate: taskDue || null,
          durationDays: initialAction.durationDays,
        };
      } else if (initialAction.kind === "update_task_deadline") {
        payload = {
          kind: "update_task_deadline",
          actionId: initialAction.actionId,
          taskId: initialAction.taskId,
          expectedVersion: initialAction.expectedVersion,
          proposedDeadline: newDeadline,
        };
      } else if (initialAction.kind === "update_task_status") {
        payload = {
          kind: "update_task_status",
          actionId: initialAction.actionId,
          taskId: initialAction.taskId,
          expectedVersion: initialAction.expectedVersion,
          proposedStatus: initialAction.proposedStatus,
        };
      } else {
        const chosen = meetingItems.filter((i) => i.selected && i.title.trim());
        if (chosen.length === 0) {
          setError("Select at least one task before creating.");
          setBusy(false);
          return;
        }
        payload = {
          kind: "create_tasks_from_meeting",
          actionId: initialAction.actionId,
          projectId: initialAction.projectId,
          items: chosen.map((i) => ({
            title: i.title.trim(),
            ownerId: i.ownerId || null,
            dueDate: i.dueDate || null,
          })),
        };
      }

      const res = await fetch(`/api/v1/workspaces/${workspaceId}/assistant/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          humanizeError(
            data?.error?.message,
            "We couldn't complete this action. Please review and try again.",
            res.status,
          ),
        );
        return;
      }
      setStatus("executed");
      setResultMsg(data.message ?? "Changes saved.");
      setResultHref(data.resultHref);
      onExecuted?.();
    } catch (err) {
      setError(humanizeError(err, "You're offline. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  if (status === "executed") {
    return (
      <div className="border border-work-side/50 bg-work-tint p-3.5 text-[13px] text-ink">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-work-side" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{resultMsg}</p>
            {resultHref ? (
              <Link
                href={resultHref}
                className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-impact hover:underline"
              >
                Open updated item <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (status === "cancelled") {
    return (
      <div className="border border-rule bg-[#F5F7F4] px-3 py-2 text-[12px] text-muted">
        Action cancelled. Nothing was changed.
      </div>
    );
  }

  const selectedCount = meetingItems.filter((i) => i.selected).length;

  return (
    <div className="border border-ink bg-paper p-3.5 text-[13px]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
          Preview · Nothing saved yet
        </span>
        {initialAction.kind === "create_task" && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-[11px] font-medium text-impact hover:underline"
          >
            {editing ? "Done editing" : "Edit details"}
          </button>
        )}
      </div>

      {initialAction.kind === "create_task" && (
        <div className="space-y-2">
          {editing ? (
            <>
              <label className="block">
                <span className="text-[11px] text-muted">Task name</span>
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="mt-0.5 min-h-[34px] w-full border border-outline bg-paper px-2 text-[13px] text-ink"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-muted">Assigned to</span>
                  <select
                    value={taskOwnerId}
                    onChange={(e) => setTaskOwnerId(e.target.value)}
                    className="mt-0.5 min-h-[34px] w-full border border-outline bg-paper px-2 text-[12px] text-ink"
                  >
                    <option value="">Unassigned</option>
                    {initialAction.availableOwners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Deadline</span>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="mt-0.5 min-h-[34px] w-full border border-outline bg-paper px-2 text-[12px] text-ink"
                  />
                </label>
              </div>
            </>
          ) : (
            <dl className="space-y-1">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Task</dt>
                <dd className="font-medium text-ink text-right">{taskTitle}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Project</dt>
                <dd className="text-ink">{initialAction.projectName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Assigned to</dt>
                <dd className="text-ink">
                  {initialAction.availableOwners.find((o) => o.id === taskOwnerId)?.name ??
                    "Unassigned"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Deadline</dt>
                <dd className="font-mono text-[12px] text-ink">{taskDue || "Not set"}</dd>
              </div>
            </dl>
          )}
        </div>
      )}

      {initialAction.kind === "update_task_deadline" && (
        <div className="space-y-2">
          <div className="font-medium text-ink">
            {initialAction.taskKey} · {initialAction.taskTitle}
          </div>
          <div className="grid grid-cols-2 gap-2 border border-rule bg-[#F6F8F5] p-2 text-[12px]">
            <div>
              <div className="text-muted">Current deadline</div>
              <div className="font-mono text-ink">
                {initialAction.currentDeadline ?? "Not set"}
              </div>
            </div>
            <div>
              <div className="text-muted">New deadline</div>
              <input
                type="date"
                aria-label="New deadline"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                disabled={!initialAction.canExecute}
                className="w-full border border-outline bg-paper px-1.5 py-0.5 font-mono text-[12px] text-ink"
              />
            </div>
          </div>
          {initialAction.affectedDownstream.length > 0 && (
            <div className="text-[12px] text-muted">
              <strong className="text-ink">Connected tasks:</strong>{" "}
              {initialAction.affectedDownstream.join(", ")}
            </div>
          )}
        </div>
      )}

      {initialAction.kind === "update_task_status" && (
        <div className="space-y-1">
          <div className="font-medium text-ink">
            {initialAction.taskKey} · {initialAction.taskTitle}
          </div>
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <span>{initialAction.currentStatus}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
            <span className="font-medium text-ink">
              {humanTaskStatus(initialAction.proposedStatus)}
            </span>
          </div>
        </div>
      )}

      {initialAction.kind === "create_tasks_from_meeting" && (
        <div className="space-y-2">
          <div className="text-[12px] text-muted">
            From <strong className="text-ink">{initialAction.meetingTitle}</strong>
          </div>
          {meetingItems.map((item, idx) => (
            <div key={item.id} className="flex items-start gap-2 border border-rule p-2">
              <input
                type="checkbox"
                checked={item.selected}
                onChange={(e) =>
                  setMeetingItems((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x)),
                  )
                }
                aria-label={`Include ${item.title}`}
                className="mt-1"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <input
                  value={item.title}
                  onChange={(e) =>
                    setMeetingItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                    )
                  }
                  className="w-full border border-transparent bg-transparent text-[13px] font-medium text-ink focus:border-outline focus:bg-paper focus:px-1"
                />
                <div className="text-[11px] text-muted">
                  Owner: {item.ownerName}
                  {item.dueDate ? ` · Due ${item.dueDate}` : ""}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {initialAction.permissionNote ? (
        <div className="mt-2.5 flex items-start gap-1.5 border border-evidence-side/40 bg-evidence-tint p-2 text-[12px] text-ink">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{initialAction.permissionNote}</span>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 border border-risk/30 bg-risk-tint p-2 text-[12px] text-risk">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {initialAction.kind === "update_task_deadline" &&
        initialAction.requiresLeadReview &&
        initialAction.reviewHref ? (
          <Link
            href={initialAction.reviewHref}
            className="inline-flex min-h-[34px] items-center bg-ink px-3 text-[12px] font-medium text-white hover:bg-[#1C2623]"
          >
            Review changes →
          </Link>
        ) : initialAction.canExecute ? (
          <button
            type="button"
            disabled={busy || (initialAction.kind === "create_task" && !taskTitle.trim())}
            onClick={execute}
            className="inline-flex min-h-[34px] items-center gap-1.5 bg-ink px-3 text-[12px] font-medium text-white hover:bg-[#1C2623] disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {busy
              ? "Saving…"
              : initialAction.kind === "create_task"
                ? "Create task"
                : initialAction.kind === "update_task_deadline"
                  ? "Update deadline"
                  : initialAction.kind === "update_task_status"
                    ? "Update status"
                    : `Create ${selectedCount} task${selectedCount === 1 ? "" : "s"}`}
          </button>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={() => setStatus("cancelled")}
          className="inline-flex min-h-[34px] items-center border border-rule bg-paper px-3 text-[12px] text-muted hover:border-ink hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function AssistantBlockRenderer({
  block,
  workspaceId,
  onFollowUp,
}: {
  block: AssistantBlock;
  workspaceId: string;
  onFollowUp: (prompt: string) => void;
}) {
  switch (block.type) {
    case "text":
      return (
        <div
          className={`px-3 py-2 text-[13px] leading-relaxed ${
            block.tone === "warning"
              ? "border border-risk/30 bg-risk-tint text-risk"
              : block.tone === "note"
                ? "border border-rule bg-[#F5F8F4] text-muted"
                : "text-ink"
          }`}
        >
          {block.text}
        </div>
      );

    case "task_cards":
      return (
        <div className="space-y-2">
          {block.heading ? (
            <div className="font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
              {block.heading}
            </div>
          ) : null}
          <div className="space-y-1.5">
            {block.tasks.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                className="block border border-rule bg-paper px-3 py-2.5 transition-colors hover:border-ink"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-muted">{t.taskKey}</span>
                      <span className="truncate text-[13px] font-medium text-ink">{t.title}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                      <span>{t.ownerName}</span>
                      <span>·</span>
                      <span className={t.isOverdue ? "font-medium text-risk" : ""}>
                        {t.isOverdue ? `Overdue (${t.deadlineLabel})` : t.deadlineLabel}
                      </span>
                      {t.dependentsCount > 0 ? (
                        <>
                          <span>·</span>
                          <span className="text-impact">
                            {t.dependentsCount} waiting
                          </span>
                        </>
                      ) : null}
                    </div>
                    {t.isBlocked && t.blockedNote ? (
                      <div className="mt-1 text-[11px] text-risk">Blocked: {t.blockedNote}</div>
                    ) : null}
                  </div>
                  <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      );

    case "project_card":
      return (
        <Link
          href={block.href}
          className="block border border-rule bg-paper p-3.5 transition-colors hover:border-ink"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-medium text-ink">{block.name}</span>
            <span
              className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                block.statusTone === "risk"
                  ? "border-risk/30 bg-risk-tint text-risk"
                  : "border-work-side/40 bg-work-tint text-ink"
              }`}
            >
              {block.statusLabel}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-[12px]">
            <div>
              <div className="text-muted">Progress</div>
              <div className="font-mono tabular-nums text-ink">
                {block.completedCount} / {block.totalCount} done
              </div>
            </div>
            <div>
              <div className="text-muted">Time cushion</div>
              <div className="font-mono tabular-nums text-ink">{block.cushionUsed}</div>
            </div>
            <div>
              <div className="text-muted">Original deadline</div>
              <div className="font-mono text-ink">{block.originalDeadline}</div>
            </div>
            <div>
              <div className="text-muted">Expected deadline</div>
              <div
                className={`font-mono ${
                  block.expectedDeadline !== block.originalDeadline ? "text-risk" : "text-ink"
                }`}
              >
                {block.expectedDeadline}
              </div>
            </div>
          </div>
        </Link>
      );

    case "document_preview":
      return (
        <Link
          href={block.href}
          className="block border border-rule bg-paper p-3.5 transition-colors hover:border-ink"
        >
          <div className="flex items-center gap-2 text-[11px] text-muted">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{block.kindLabel}</span>
            <span>·</span>
            <span>{block.versionLabel}</span>
          </div>
          <div className="mt-1.5 text-[14px] font-medium text-ink">{block.title}</div>
          <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-muted">{block.excerpt}</p>
        </Link>
      );

    case "meeting_preview":
      return (
        <div className="space-y-2.5 border border-rule bg-paper p-3.5 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-ink">{block.title}</span>
            <span className="text-muted">{block.dateLabel}</span>
          </div>
          {block.decisions.length > 0 && (
            <div>
              <div className="font-mono text-[10px] uppercase text-decision">Confirmed decisions</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-ink">
                {block.decisions.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {block.actions.length > 0 && (
            <div>
              <div className="font-mono text-[10px] uppercase text-impact">Suggested follow-ups</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-ink">
                {block.actions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}
          <Link
            href={block.href}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-ink hover:underline"
          >
            Open meeting notes <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      );

    case "activity_summary":
      return (
        <div className="space-y-2 border border-rule bg-paper p-3.5 text-[12px]">
          <div className="font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
            {block.windowLabel}
          </div>
          {block.groups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <div className="text-[11px] font-medium text-ink">{group.label}</div>
              {group.items.map((item, i) => (
                <div key={i} className="border-l-2 border-rule pl-2.5">
                  <div className="text-ink">
                    <strong>{item.who}:</strong> {item.summary}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {item.when}
                    {item.href ? (
                      <Link href={item.href} className="ml-1 text-impact hover:underline">
                        Open
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      );

    case "dependency_preview":
      return (
        <div className="space-y-2 border border-rule bg-paper p-3.5 text-[12px]">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted">
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Connected tasks · {block.focalKey}
          </div>
          {block.upstream.length > 0 && (
            <div>
              <div className="text-[11px] text-muted">Must finish first</div>
              {block.upstream.map((u) => (
                <Link
                  key={u.taskKey}
                  href={u.href}
                  className="mt-1 flex items-center justify-between border border-rule px-2 py-1 text-ink hover:border-ink"
                >
                  <span>
                    {u.taskKey} · {u.title}
                  </span>
                  <span className="text-[10px] text-muted">{u.status}</span>
                </Link>
              ))}
            </div>
          )}
          <div className="border border-ink bg-brief/40 px-2 py-1.5 font-medium text-ink">
            {block.focalKey} · {block.focalTitle}
          </div>
          {block.downstream.length > 0 && (
            <div>
              <div className="text-[11px] text-muted">Waiting on this task</div>
              {block.downstream.map((d) => (
                <Link
                  key={d.taskKey}
                  href={d.href}
                  className="mt-1 flex items-center justify-between border border-rule px-2 py-1 text-ink hover:border-ink"
                >
                  <span>
                    {d.taskKey} · {d.title}
                  </span>
                  <span className="text-[10px] text-muted">{d.status}</span>
                </Link>
              ))}
            </div>
          )}
          {block.note ? <p className="text-[11px] text-risk">{block.note}</p> : null}
        </div>
      );

    case "risk_card":
      return (
        <div className="border border-risk/30 bg-risk-tint p-3.5 text-[12px]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-risk" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[10px] uppercase text-risk">{block.distinction}</div>
              <p className="mt-1 text-[13px] font-medium text-risk">{block.headline}</p>
              <p className="mt-1 text-ink/85">{block.detail}</p>
              <div className="mt-1.5 text-[11px] text-muted">
                {block.cushionLabel} · {block.affectedCount} affected
              </div>
              <Link
                href={block.reviewHref}
                className="mt-2.5 inline-flex min-h-[32px] items-center gap-1 bg-risk px-3 text-[12px] font-medium text-white hover:bg-[#7A2312]"
              >
                {block.reviewLabel} <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      );

    case "source_refs":
      return (
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
            Sources
          </div>
          <div className="flex flex-wrap gap-1.5">
            {block.items.map((item, i) => (
              <Link
                key={`${item.href}-${i}`}
                href={item.href}
                className="inline-flex items-center gap-1.5 border border-rule bg-paper px-2 py-1 text-[11px] text-ink hover:border-ink"
              >
                <SourceIcon kind={item.kind} />
                <span className="max-w-[180px] truncate">{item.title}</span>
              </Link>
            ))}
          </div>
        </div>
      );

    case "action_preview":
      return <ActionPreviewCard workspaceId={workspaceId} initialAction={block.action} />;

    case "navigation_action":
      return (
        <Link
          href={block.href}
          className="flex items-center justify-between gap-2 border border-rule bg-paper px-3 py-2.5 text-[13px] text-ink hover:border-ink"
        >
          <div>
            <div className="font-medium">{block.label}</div>
            {block.description ? (
              <div className="text-[11px] text-muted">{block.description}</div>
            ) : null}
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      );

    case "clarification":
      return (
        <div className="space-y-2 border border-rule bg-[#F6F8F5] p-3 text-[12px]">
          <p className="font-medium text-ink">{block.prompt}</p>
          <div className="flex flex-wrap gap-1.5">
            {block.options.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => onFollowUp(opt.followUp)}
                className="border border-outline bg-paper px-2.5 py-1.5 text-left text-[12px] text-ink hover:border-ink hover:bg-brief/40"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      );

    case "guidance":
      return (
        <div className="space-y-2 border border-rule bg-paper p-3.5 text-[12px]">
          <div className="font-medium text-ink">{block.feature}</div>
          {block.steps.length > 0 && (
            <ol className="list-decimal space-y-1 pl-4 text-ink/90">
              {block.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          {block.actionHref && block.actionLabel ? (
            <Link
              href={block.actionHref}
              className="mt-1 inline-flex min-h-[32px] items-center gap-1 border border-ink bg-ink px-3 text-[12px] font-medium text-white hover:bg-[#1C2623]"
            >
              {block.actionLabel} <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      );
  }
}
