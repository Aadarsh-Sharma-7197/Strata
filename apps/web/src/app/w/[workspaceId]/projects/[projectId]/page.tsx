import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { computeForecast, formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { RiskBanner, StatusPill } from "@strata/ui";
import { AskAssistantButton } from "@/components/assistant-provider";

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>;
}) {
  const { workspaceId, projectId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  let ctx, project;
  try {
    ctx = store.getAuthContext(workspaceId, userId);
    project = store.getProject(ctx, projectId);
  } catch {
    notFound();
  }

  const tasks = store.listTasks(ctx, projectId);
  const edges = store.listDependencies(ctx, projectId);
  const activeSig = store.signals.find((s) => s.projectId === projectId && s.status === "active" && s.reportedFinishDate);
  const forecast = computeForecast({
    project,
    tasks,
    edges,
    constraints:
      activeSig && activeSig.taskId && activeSig.reportedFinishDate
        ? [{ taskId: activeSig.taskId, earliestFinishDate: activeSig.reportedFinishDate, reason: activeSig.reason }]
        : [],
    asOfDate: "2027-03-02",
  });
  const decisions = store.listDecisions(ctx, projectId);

  return (
    <div className="max-w-[1160px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        timezone={project.calendar.timezone}
        signalId={store.listProposals(ctx,projectId).find(p=>p.status==="awaiting_review" && p.signalId)?.signalId}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />

      {forecast.riskState === "at_risk" && activeSig ? (
        <div className="mb-6">
          <RiskBanner
            headline={forecast.headline}
            supporting={forecast.supportingText}
            action={
              <Link
                href={`/w/${workspaceId}/projects/${projectId}/impact/${activeSig.id}`}
                className="inline-flex min-h-[40px] items-center bg-risk px-3.5 text-[13px] font-medium text-white hover:bg-[#7A2312]"
              >
                Review changes →
              </Link>
            }
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-rule bg-paper p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">Original deadline</div>
          <div className="mt-2 text-[26px] font-normal tabular-nums text-ink">
            {formatShortDate(project.targetReleaseDate)}
          </div>
        </div>
        <div className="border border-rule bg-paper p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">Expected deadline</div>
          <div className={`mt-2 text-[26px] font-normal tabular-nums ${forecast.releaseSlipDays > 0 ? "text-risk" : "text-ink"}`}>
            {formatShortDate(forecast.earliestReleaseFinish)}
          </div>
        </div>
        <div className="border border-rule bg-paper p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">Time cushion used</div>
          <div className="mt-2 text-[26px] font-normal tabular-nums text-ink">
            {forecast.bufferConsumedDays} / {forecast.baselineBufferDays}d
          </div>
        </div>
        <div className="border border-rule bg-paper p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">Tasks complete</div>
          <div className="mt-2 text-[26px] font-normal tabular-nums text-ink">
            {tasks.filter((t) => t.status === "done").length} / {tasks.length}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border border-rule bg-paper">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <h2 className="text-[15px] font-medium text-ink">Project tasks</h2>
            <div className="flex items-center gap-3">
              <AskAssistantButton prompt="Summarize this project" label="Summarize" />
              <Link href={`/w/${workspaceId}/projects/${projectId}/work`} className="font-mono text-[11px] uppercase text-muted hover:text-ink">
                View all tasks →
              </Link>
            </div>
          </div>
          <div className="divide-y divide-rule">
            {forecast.rows.map((r) => (
              <Link
                key={r.taskId}
                href={`/w/${workspaceId}/projects/${projectId}/work/${r.taskId}`}
                className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-[#F3F7F2]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[12px] text-muted">{r.taskKey}</span>
                  <span className="text-[14px] text-ink">{r.title}</span>
                </div>
                <StatusPill
                  tone={r.statusLabel === "at_risk" ? "risk" : r.affected ? "impact" : "work"}
                  label={r.statusLabel === "unchanged" ? "Unchanged" : formatShortDate(r.forecastFinish)}
                />
              </Link>
            ))}
          </div>
        </section>

        <section className="border border-rule bg-paper">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <h2 className="text-[15px] font-medium text-ink">Recent decisions</h2>
            <Link href={`/w/${workspaceId}/projects/${projectId}/decisions`} className="font-mono text-[11px] uppercase text-muted hover:text-ink">
              All decisions →
            </Link>
          </div>
          <div className="divide-y divide-rule">
            {decisions.map((d) => (
              <div key={d.id} className="px-4 py-3">
                <div className="text-[14px] font-medium text-ink">{d.title}</div>
                <p className="mt-1 text-[13px] text-muted">{d.outcome}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
