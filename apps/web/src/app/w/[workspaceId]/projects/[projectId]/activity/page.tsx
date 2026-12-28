import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { StatusPill } from "@strata/ui";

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
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />

      <div className="divide-y divide-rule border border-rule bg-paper">
        {events.map((e) => (
          <div key={e.id} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[120px_1fr_auto] sm:items-center">
            <span className="font-mono text-[11px] text-muted">{e.createdAt.slice(0, 10)}</span>
            <div>
              <div className="text-[14px] font-medium text-ink">{e.operation}</div>
              <p className="text-[13px] text-muted">{e.summary}</p>
            </div>
            <StatusPill tone={e.outcome === "applied" ? "work" : e.outcome === "denied" ? "risk" : "neutral"} label={e.outcome} />
          </div>
        ))}
      </div>
    </div>
  );
}
