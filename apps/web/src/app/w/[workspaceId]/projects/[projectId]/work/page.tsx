import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { WorkBoardClient } from "@/components/work-board-client";

export const metadata = {
  title: "Work",
};

export default async function WorkPage({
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
  const users = store.listUsersInWorkspace(ctx);

  return (
    <div className="max-w-[1200px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        timezone={project.calendar.timezone}
        signalId={store.listProposals(ctx,projectId).find(p=>p.status==="awaiting_review" && p.signalId)?.signalId}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />
      <WorkBoardClient
        workspaceId={workspaceId}
        projectId={projectId}
        initialTasks={tasks}
        users={users}
      />
    </div>
  );
}
