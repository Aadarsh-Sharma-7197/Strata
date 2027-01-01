import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { DiscussionClient } from "@/components/discussion-client";

export const metadata = {
  title: "Discussion",
};

export default async function DiscussionPage({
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

  const threads = store.listThreads(ctx, projectId);
  const messages = threads.flatMap((t) => store.listMessages(ctx, t.id));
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
      <DiscussionClient
        workspaceId={workspaceId}
        projectId={projectId}
        threads={threads}
        initialMessages={messages}
        users={users}
        currentUserId={ctx.userId}
      />
    </div>
  );
}
