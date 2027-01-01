import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { BriefPlannerClient } from "@/components/brief-planner-client";

export const metadata = {
  title: "Plan with AI",
};

export default async function BriefPlannerPage({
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

  return (
    <div className="max-w-[1280px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        timezone={project.calendar.timezone}
        signalId={store.listProposals(ctx,projectId).find(p=>p.status==="awaiting_review" && p.signalId)?.signalId}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />
      <BriefPlannerClient workspaceId={workspaceId} projectId={projectId} />
    </div>
  );
}
