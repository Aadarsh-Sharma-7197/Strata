import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { StatusPill } from "@strata/ui";
import { humanDate, humanOperation, humanOutcome } from "@/lib/ux-copy";

export const metadata = {
  title: "Activity",
};

export default async function ProjectActivityPage({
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

  const events = store.listAudit(ctx, projectId);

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

      <div className="divide-y divide-rule border border-rule bg-paper">
        {events.map((e) => (
          <div key={e.id} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[120px_1fr_auto] sm:items-center">
            <span className="font-mono text-[11px] text-muted">{humanDate(e.createdAt)}</span>
            <div>
              <div className="text-[14px] font-medium text-ink">{humanOperation(e.operation)}</div>
              <p className="text-[13px] text-muted">{e.summary}</p>
            </div>
            <StatusPill tone={e.outcome === "applied" ? "work" : e.outcome === "denied" ? "risk" : "neutral"} label={humanOutcome(e.outcome)} />
          </div>
        ))}
      </div>
    </div>
  );
}
