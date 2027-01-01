import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { computeForecast, formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { TimelineClient } from "@/components/timeline-client";

export const metadata = {
  title: "Timeline",
};

export default async function TimelinePage({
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
  const users = store.listUsersInWorkspace(ctx);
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

  return (
    <div className="max-w-[1320px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        timezone={project.calendar.timezone}
        signalId={store.listProposals(ctx,projectId).find(p=>p.status==="awaiting_review" && p.signalId)?.signalId}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />
      <TimelineClient
        workspaceId={workspaceId}
        projectId={projectId}
        tasks={tasks}
        users={users}
        initialEdges={edges}
        forecast={forecast}
        calendar={project.calendar}
      />
    </div>
  );
}
