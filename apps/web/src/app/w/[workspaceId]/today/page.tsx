import { Lens } from "@/components/lens";
import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { EmptyState, RiskBanner, StatusPill } from "@strata/ui";
import { formatShortDate } from "@strata/domain";

export const metadata = {
  title: "Today",
};

export default async function TodayPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const projects = store.listProjects(ctx);
  const proposals = store.listProposals(ctx).filter((p) => p.status === "awaiting_review");

  const primaryProject = projects[0];
  const tasks = primaryProject ? store.listTasks(ctx, primaryProject.id) : [];

  return (
    <div className="max-w-[1160px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Today · Mon/Tue Mar 2027 fixture clock
          </span>
          <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
            Decisions & handoffs
          </h1>
        </div>
        {primaryProject ? (
          <Link
            href={`/w/${workspaceId}/projects/${primaryProject.id}/plan`}
            className="inline-flex min-h-[42px] items-center border border-ink bg-ink px-4 text-[13px] font-medium text-white hover:bg-[#1C2623]"
          >
            Draft launch plan
          </Link>
        ) : null}
      </div>

      {proposals.length > 0 ? (
        <RiskBanner
          headline={proposals[0]!.summary}
          supporting="Mina reported the partner sandbox is down (Tue Mar 9 handoff). 4 date changes await lead review."
          action={
            <Link
              href={`/w/${workspaceId}/projects/${proposals[0]!.projectId}/impact/${proposals[0]!.signalId ?? "sig-gc-api-delay"}`}
              className="inline-flex min-h-[40px] items-center border border-risk bg-risk px-3.5 text-[13px] font-medium text-white hover:bg-[#7A2312]"
            >
              {proposals[0]!.title} →
            </Link>
          }
        />
      ) : (
        <EmptyState
          title="All caught up"
          description="No pending schedule reviews require your decision right now."
        />
      )}

      {/* Key Rollup Counts (every count links to its underlying records) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href={
            primaryProject
              ? `/w/${workspaceId}/projects/${primaryProject.id}/work`
              : `/w/${workspaceId}/projects`
          }
          className="border border-rule bg-paper p-5 transition-colors hover:border-ink"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Active tasks
          </div>
          <div className="mt-2 font-sans text-[42px] font-normal leading-none tabular-nums text-ink">
            {tasks.length}
          </div>
          <div className="mt-2 text-[13px] text-muted">View work table →</div>
        </Link>

        <Link
          href={`/w/${workspaceId}/inbox`}
          className="border border-rule bg-paper p-5 transition-colors hover:border-ink"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Pending reviews
          </div>
          <div className="mt-2 font-sans text-[42px] font-normal leading-none tabular-nums text-ink">
            {proposals.length}
          </div>
          <div className="mt-2 text-[13px] text-muted">Open approvals →</div>
        </Link>

        <Link
          href={`/w/${workspaceId}/projects`}
          className="border border-rule bg-paper p-5 transition-colors hover:border-ink"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Accessible projects
          </div>
          <div className="mt-2 font-sans text-[42px] font-normal leading-none tabular-nums text-ink">
            {projects.length}
          </div>
          <div className="mt-2 text-[13px] text-muted">Browse directory →</div>
        </Link>
      </div>

      {/* Upcoming Handoffs */}
      {primaryProject ? (
        <section className="border border-rule bg-paper">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <h2 className="text-[16px] font-medium text-ink">
              Upcoming handoffs · {primaryProject.name}
            </h2>
            <Link
              href={`/w/${workspaceId}/projects/${primaryProject.id}/timeline`}
              className="font-mono text-[11px] uppercase tracking-[0.04em] text-muted hover:text-ink"
            >
              Open timeline →
            </Link>
          </div>
          <div className="divide-y divide-rule">
            {tasks.map((t) => (
              <Link
                key={t.id}
                href={`/w/${workspaceId}/projects/${primaryProject.id}/work/${t.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#F3F7F2]"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[12px] text-muted">{t.taskKey}</span>
                  <span className="text-[14px] font-medium text-ink">{t.title}</span>
                  {t.blockedReason ? <StatusPill tone="risk" label="Blocked" /> : null}
                </div>
                <span className="font-mono text-[12px] tabular-nums text-muted">
                  Committed {formatShortDate(t.committedFinish)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {primaryProject && (
        <Lens
          title="Days with handoffs"
          description={
            "Committed finishes in " +
            primaryProject.name +
            ". Select a date to see which tasks land together."
          }
          unit="Tasks by date"
          accent="#23e6a4"
          rows={[...new Set(tasks.map((t) => t.committedFinish).filter(Boolean))]
            .sort()
            .map((date) => {
              const group = tasks.filter((t) => t.committedFinish === date);
              return {
                name: formatShortDate(date, true),
                value: group.length,
                detail: group.map((t) => t.title).join(" · "),
                link: "/w/" + workspaceId + "/projects/" + primaryProject.id + "/timeline",
              };
            })}
        />
      )}
    </div>
  );
}
