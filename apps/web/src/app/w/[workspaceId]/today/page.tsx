import { Shortcut, District, Initial } from "@/components/workspace-kit";
import { Lens } from "@/components/lens";
import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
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

  const names = new Map(store.listUsersInWorkspace(ctx).map((user) => [user.id, user.name]));
  const lead = proposals[0];
  const project = projects.find((p) => p.id === lead?.projectId);
  const item = lead?.items[0];
  const root = "/w/" + workspaceId;
  const board = primaryProject ? root + "/projects/" + primaryProject.id : null;
  const stats = [
    {
      name: primaryProject ? "Tasks · " + primaryProject.name : "Tasks",
      count: tasks.length,
      href: board ? board + "/work" : root + "/projects",
      action: board ? "View tasks" : "Browse projects",
    },
    {
      name: "Pending reviews",
      count: proposals.length,
      href: root + "/inbox",
      action: "Open inbox",
    },
    {
      name: "Your projects",
      count: projects.length,
      href: root + "/projects",
      action: "Browse projects",
    },
  ];
  return (
    <div className="max-w-[1160px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[36px] tracking-[-.04em]">Today</h1>
        {board && (
          <Link className="clarity-link" href={board + "/plan"}>
            Plan with AI →
          </Link>
        )}
      </div>
      {lead && project && (
        <section className="impact-summary-link">
          <div>
            <small>Schedule update · {project.name}</small>
            <h2>{lead.summary || lead.title}</h2>
            {item && (
              <p>
                {item.label} · Original deadline {formatShortDate(item.oldValue)} → Expected{" "}
                {formatShortDate(item.newValue)}
              </p>
            )}
          </div>
          <District seed={project.id} scene="review" />
          <Link
            href={
              lead.signalId
                ? root + "/projects/" + project.id + "/impact/" + lead.signalId
                : root + "/approvals/" + lead.id
            }
          >
            {lead.signalId ? "Review impact" : "View proposal"} →
          </Link>
        </section>
      )}
      <div className="action-strip">
        {stats.map((s, i) => (
          <Shortcut
            key={s.name}
            index={i}
            label={s.name}
            href={s.href}
            count={s.count}
            action={s.action}
          />
        ))}
      </div>
      {board && primaryProject && (
        <section className="handoff-list">
          <div>
            <h2>Upcoming handoffs · {primaryProject.name}</h2>
            <Link className="clarity-link" href={board + "/timeline"}>
              View timeline →
            </Link>
          </div>
          {tasks.map((t) => (
            <Link key={t.id} href={board + "/work/" + t.id}>
              <span>
                <small>{t.taskKey}</small> <strong>{t.title}</strong>{" "}
                {t.blockedReason && <StatusPill tone="risk" label="Blocked" />}
              </span>
              <span>
                <Initial name={names.get(t.ownerId ?? "") ?? "Unassigned"} />{" "}
                {t.ownerId ? (names.get(t.ownerId) ?? "Unassigned") : "Unassigned"}
              </span>
              <span>Due {formatShortDate(t.committedFinish)}</span>
              <b aria-hidden>→</b>
            </Link>
          ))}
          {!tasks.length && (
            <p>No tasks yet. Use Plan with AI to turn a brief into tasks.</p>
          )}
        </section>
      )}
      {primaryProject && (
        <Lens
          title="Days with handoffs"
          description={
            "Planned deadlines in " +
            primaryProject.name +
            ". Select a date to see which tasks finish together."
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
