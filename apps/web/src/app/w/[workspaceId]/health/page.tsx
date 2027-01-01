import { Lens } from "@/components/lens";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanDate, humanOperation, humanTaskStatus } from "@/lib/ux-copy";

export const metadata = {
  title: "Weekly Health",
};

export default async function HealthPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const projects = store.listProjects(ctx);
  const primary = projects[0];
  const tasks = primary ? store.listTasks(ctx, primary.id) : [];
  const audit = store.listAudit(ctx);
  const openRisks = store.signals.filter(
    (s) =>
      projects.some((p) => p.id === s.projectId) &&
      s.workspaceId === workspaceId &&
      s.status === "active",
  ).length;
  const decisions = store.listDecisions(ctx);

  return (
    <div className="max-w-[1160px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Weekly summary · Sample project data
          </span>
          <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
            Project health
          </h1>
        </div>
        <StatusPill tone="work" label="Live from project tasks" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-rule bg-paper p-5">
          <div className="font-mono text-[11px] uppercase text-muted">Project tasks</div>
          <div className="mt-2 text-[38px] font-normal tabular-nums text-ink">{tasks.length}</div>
        </div>
        <div className="border border-rule bg-paper p-5">
          <div className="font-mono text-[11px] uppercase text-muted">Open risks</div>
          <div className="mt-2 text-[38px] font-normal tabular-nums text-risk">{openRisks}</div>
        </div>
        <div className="border border-rule bg-paper p-5">
          <div className="font-mono text-[11px] uppercase text-muted">Decisions made</div>
          <div className="mt-2 text-[38px] font-normal tabular-nums text-ink">
            {decisions.length}
          </div>
        </div>
        <div className="border border-rule bg-paper p-5">
          <div className="font-mono text-[11px] uppercase text-muted">Recent updates</div>
          <div className="mt-2 text-[38px] font-normal tabular-nums text-ink">{audit.length}</div>
        </div>
      </div>

      <section className="border border-rule bg-paper p-5">
        <h2 className="text-[17px] font-medium text-ink">
          Recent activity
        </h2>
        <div className="mt-4 divide-y divide-rule border-t border-rule">
          {audit.slice(0, 16).map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13px]"
            >
              <div>
                <span className="mr-2 font-mono text-[11px] text-muted">
                  {humanDate(a.createdAt)}
                </span>
                <span className="font-medium text-ink">{humanOperation(a.operation)}</span>
                <span className="ml-2 text-muted">— {a.summary}</span>
              </div>
              <StatusPill tone="neutral" label={a.actorType === "agent" ? "AI suggestion" : a.actorType === "system" ? "Automatic" : "Team member"} />
            </div>
          ))}
        </div>
      </section>
      {primary && (
        <Lens
          title="Tasks by stage"
          description={
            "Where work currently stands in " +
            primary.name +
            ". Select a stage to see which tasks are in it."
          }
          unit="Tasks"
          accent="#89b8ff"
          rows={["planned", "in_progress", "in_review", "done", "cancelled"].map((status) => {
            const group = tasks.filter((t) => t.status === status);
            return {
              name: humanTaskStatus(status),
              value: group.length,
              detail: group.map((t) => t.title).join(" · ") || "No tasks in this stage.",
              link: "/w/" + workspaceId + "/projects/" + primary.id + "/work",
            };
          })}
        />
      )}
    </div>
  );
}
