import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { ProjectTabs } from "@/components/project-tabs";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Decisions",
};

export default async function DecisionsPage({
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

  const decisions = store.listDecisions(ctx, projectId);
  const users = store.listUsersInWorkspace(ctx);

  return (
    <div className="max-w-[960px]">
      <ProjectTabs
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        targetReleaseDate={formatShortDate(project.targetReleaseDate)}
      />

      <div className="divide-y divide-rule border border-rule bg-paper">
        {decisions.map((d) => (
          <article key={d.id} className="border-l-4 border-decision p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusPill tone="decision" label="Committed decision" />
                <span className="font-mono text-[11px] text-muted">{d.decidedAt.slice(0, 10)}</span>
              </div>
              <span className="text-[12px] text-muted">
                Decided by {users.find((u) => u.id === d.decidedBy)?.name ?? d.decidedBy}
              </span>
            </div>
            <h2 className="mt-2 text-[19px] font-medium text-ink">{d.title}</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{d.outcome}</p>
            {d.receiptId ? (
              <div className="mt-3 font-mono text-[11px] text-work-side">
                Receipt: {d.receiptId} ·{" "}
                <Link href={`/w/${workspaceId}/settings/audit`} className="underline">
                  View audit trail
                </Link>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
