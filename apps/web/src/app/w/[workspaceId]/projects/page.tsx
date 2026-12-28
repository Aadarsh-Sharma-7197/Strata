import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { formatShortDate } from "@strata/domain";
import { EmptyState, StatusPill } from "@strata/ui";

export const metadata = {
  title: "Projects",
};

export default async function ProjectsDirectoryPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const projects = store
    .listProjects(ctx)
    .sort((a, b) => a.targetReleaseDate.localeCompare(b.targetReleaseDate));

  return (
    <div className="max-w-[1160px] space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Projects directory · Sorted by target milestone
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">Projects</h1>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No accessible projects"
          description="Private projects require explicit membership. Contact your workspace owner for access."
        />
      ) : (
        <div className="project-covers grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const tasks = store.listTasks(ctx, p.id);
            const openProposals = store
              .listProposals(ctx, p.id)
              .filter((x) => x.status === "awaiting_review").length;
            return (
              <Link
                key={p.id}
                href={`/w/${workspaceId}/projects/${p.id}`}
                className="flex flex-col justify-between border border-rule bg-paper p-5 transition-colors hover:border-ink"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
                      {p.key}
                    </span>
                    {openProposals > 0 ? (
                      <StatusPill tone="risk" label={`${openProposals} review pending`} />
                    ) : (
                      <StatusPill tone="work" label="On track" />
                    )}
                  </div>
                  <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-ink">
                    {p.name}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{p.description}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-rule pt-3 font-mono text-[11px] tabular-nums text-muted">
                  <span>Target {formatShortDate(p.targetReleaseDate)}</span>
                  <span>{tasks.length} tasks</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      {projects.map((p) => {
        const tasks = store
          .listTasks(ctx, p.id)
          .sort((a, b) => (a.committedFinish ?? "z").localeCompare(b.committedFinish ?? "z"));
        return (
          <section className="schedule-index" key={p.id} data-reveal>
            <span className="strata-label-pill">Commitments / {p.key}</span>
            <h2>{p.name} handoffs</h2>
            <p>
              Open a task to inspect its owner and dependencies. Dates reflect the committed plan.
            </p>
            {tasks.map((t, i) => (
              <Link
                key={t.id}
                href={"/w/" + workspaceId + "/projects/" + p.id + "/work/" + t.id}
                style={{ animationDelay: i * 45 + "ms" }}
              >
                <span>{formatShortDate(t.committedFinish, true)}</span>
                <strong>{t.title}</strong>
                <span>{t.status.replaceAll("_", " ")} ↗</span>
              </Link>
            ))}
            <Link href={"/w/" + workspaceId + "/projects/" + p.id + "/timeline"}>Timeline ↗</Link>
          </section>
        );
      })}
    </div>
  );
}
