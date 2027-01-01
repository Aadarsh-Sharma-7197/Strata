import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { StatusPill } from "@strata/ui";
import { humanTaskStatus } from "@/lib/ux-copy";
import { AskAssistantButton } from "@/components/assistant-provider";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string; taskId: string }>;
}) {
  const { workspaceId, projectId, taskId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  let ctx, project, task;
  try {
    ctx = store.getAuthContext(workspaceId, userId);
    project = store.getProject(ctx, projectId);
    task = store.getTask(ctx, taskId);
  } catch {
    notFound();
  }

  const users = store.listUsersInWorkspace(ctx);
  const edges = store.listDependencies(ctx, projectId);
  const preds = edges
    .filter((e) => e.successorId === task.id && e.type === "finish_to_start")
    .map((e) => store.tasks.find((t) => t.id === e.predecessorId))
    .filter(Boolean);
  const succs = edges
    .filter((e) => e.predecessorId === task.id && e.type === "finish_to_start")
    .map((e) => store.tasks.find((t) => t.id === e.successorId))
    .filter(Boolean);

  return (
    <div className="max-w-[960px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        timezone={project.calendar.timezone}
        signalId={store.listProposals(ctx,projectId).find(p=>p.status==="awaiting_review" && p.signalId)?.signalId}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />

      <Link
        href={`/w/${workspaceId}/projects/${projectId}/work`}
        className="mb-4 inline-block font-mono text-[12px] uppercase tracking-[0.04em] text-muted hover:text-ink"
      >
        ← Back to tasks
      </Link>

      <article className="border border-rule bg-paper p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[12px] uppercase text-muted">{task.taskKey}</span>
          <StatusPill tone="work" label={humanTaskStatus(task.status)} />
          {task.baselineProtected ? <StatusPill tone="decision" label="Protected deadline" /> : null}
          {task.blockedReason ? <StatusPill tone="risk" label={task.blockedReason} /> : null}
        </div>

        <h2 className="mt-3 text-[28px] font-normal tracking-[-0.03em] text-ink">{task.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <AskAssistantButton prompt="Explain this task and what depends on it" label="Explain this task" />
          <AskAssistantButton prompt="Break this task into smaller tasks" label="Suggest steps" />
        </div>
        <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-muted">{task.description}</p>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-rule py-4 sm:grid-cols-4">
          <div>
            <dt className="font-mono text-[11px] uppercase text-muted">Owner</dt>
            <dd className="mt-1 text-[14px] font-medium text-ink">
              {users.find((u) => u.id === task.ownerId)?.name ?? "Unassigned"}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] uppercase text-muted">Original deadline</dt>
            <dd className="mt-1 font-mono text-[14px] tabular-nums text-ink">
              {formatShortDate(task.committedFinish)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] uppercase text-muted">Duration</dt>
            <dd className="mt-1 font-mono text-[14px] tabular-nums text-ink">
              {task.isMilestone ? "0d (milestone)" : task.durationDays !== null ? `${task.durationDays} workdays` : "Missing"}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] uppercase text-muted">Release gate</dt>
            <dd className="mt-1 text-[14px] text-ink">{task.isReleaseGate ? "Yes" : "No"}</dd>
          </div>
        </dl>

        {task.acceptanceCriteria.length > 0 ? (
          <section className="mt-6">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              Acceptance criteria
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-ink">
              {task.acceptanceCriteria.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="border border-rule p-4">
            <h3 className="font-mono text-[11px] uppercase text-muted">Must finish first</h3>
            {preds.length === 0 ? (
              <p className="mt-2 text-[13px] text-muted">No earlier tasks required</p>
            ) : (
              <ul className="mt-2 space-y-1 text-[14px]">
                {preds.map((p) => (
                  <li key={p!.id}>
                    <Link href={`/w/${workspaceId}/projects/${projectId}/work/${p!.id}`} className="text-impact hover:underline">
                      {p!.taskKey} · {p!.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border border-rule p-4">
            <h3 className="font-mono text-[11px] uppercase text-muted">Waiting on this task</h3>
            {succs.length === 0 ? (
              <p className="mt-2 text-[13px] text-muted">None</p>
            ) : (
              <ul className="mt-2 space-y-1 text-[14px]">
                {succs.map((s) => (
                  <li key={s!.id}>
                    <Link href={`/w/${workspaceId}/projects/${projectId}/work/${s!.id}`} className="text-impact hover:underline">
                      {s!.taskKey} · {s!.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </article>
    </div>
  );
}
