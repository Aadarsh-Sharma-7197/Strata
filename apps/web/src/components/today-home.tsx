import { Shortcut, District } from "./workspace-kit";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  Circle,
  CircleDashed,
  CircleDot,
  GitBranch,
  Inbox,
  ListChecks,
  Sparkles,
  TriangleAlert,
  Workflow,
} from "lucide-react";
import { AvatarCircle } from "@strata/ui";
import type { Data, Task } from "@/lib/team";

const when = (
  date: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) =>
  date
    ? new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
        new Date(date + "T12:00:00Z"),
      )
    : "No date";
const byDate = (a: Task, b: Task) => (a.due || "z").localeCompare(b.due || "z");
const inks = ["var(--work)", "var(--impact)", "var(--decision)"];
const sides = ["var(--work-side)", "var(--impact-side)", "var(--decision-side)"];

function Stage({ index }: { index: number }) {
  const height = [11, 23, 37][index]!;
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <path d="M10 70 60 44 110 70 60 96Z" fill="var(--ink)" opacity=".08" />
      <g transform={`translate(0 ${65 - height})`}>
        <path
          d={`M10 0 60 26 110 0v${height}L60 ${26 + height} 10 ${height}Z`}
          fill={sides[index]}
        />
        <path d={`M60 26 110 0v${height}L60 ${26 + height}Z`} fill="var(--ink)" opacity=".26" />
        <path d="M10 0 60 -26 110 0 60 26Z" fill={inks[index]} />
        <g
          transform="matrix(.95 -.49 .95 .49 60 0)"
          fill="none"
          stroke={index ? "white" : "var(--ink)"}
          strokeWidth="2.5"
        >
          {index === 0 ? (
            <path d="M-11 -7h22M-11 0H6M-11 7H1" />
          ) : index === 1 ? (
            <path d="M-12 0H12L3 -9M12 0 3 9" />
          ) : (
            <path d="M-10 0V-10H10V10H-10ZM-4 0H4" />
          )}
        </g>
      </g>
    </svg>
  );
}

type Props = {
  d: Data;
  today: string;
  me: string;
  person: (id: string) => string;
  source: (id: string) => void;
  go: (view: string, id?: string) => void;
  guide: ReactNode;
  starters: ReactNode;
  activity: ReactNode;
  extras: ReactNode;
  unread: number;
};

export function TodayHome({
  d,
  today,
  me,
  person,
  source,
  go,
  guide,
  starters,
  activity,
  extras,
  unread,
}: Props) {
  const [scope, setScope] = useState<"mine" | "team" | null>(null);
  const projects = new Map(d.projects.map((p) => [p.id, p]));
  const byId = new Map(d.tasks.map((t) => [t.id, t]));
  const open = d.tasks.filter((t) => t.status !== "Done" && projects.has(t.project)).sort(byDate);
  const mine = open.filter((t) => t.owner === me);
  const personal = scope ? scope === "mine" : mine.length > 0;
  const work = personal ? mine : open;
  const next = new Map<string, Task[]>();
  for (const task of open)
    for (const id of task.after) {
      const prev = byId.get(id);
      if (!prev || prev.project !== task.project || prev.status === "Done") continue;
      const list = next.get(id) ?? [];
      list.push(task);
      next.set(id, list);
    }
  const pending = d.risks
    .filter((r) => r.state === "Pending")
    .sort((a, b) => (a.changes[0]?.from || "z").localeCompare(b.changes[0]?.from || "z"));
  const review = pending.find(
    (r) => projects.has(r.project) && byId.get(r.task)?.project === r.project,
  );
  const handoffs = open.filter((t) => next.has(t.id));
  const lead = review ? byId.get(review.task) : (handoffs[0] ?? mine[0] ?? open[0]);
  const active = (lead && projects.get(lead.project)) ?? d.projects[0];
  const changes = new Map(review?.changes.map((c) => [c.id, c]));
  const change = lead && changes.get(lead.id);
  const path: Task[] = lead ? [lead] : [];
  while (path.length && path.length < 3) {
    const options = next.get(path[path.length - 1]!.id) ?? [];
    const following = options.find((t) => !path.includes(t) && (!review || changes.has(t.id)));
    if (!following) break;
    path.push(following);
  }
  const dates = [...new Set(handoffs.map((t) => t.due))].slice(0, 4);
  const due = open.filter((t) => t.due).slice(0, 4);
  const progress = new Map<string, { total: number; done: number }>();
  for (const t of d.tasks) {
    const stat = progress.get(t.project) ?? { total: 0, done: 0 };
    stat.total++;
    if (t.status === "Done") stat.done++;
    progress.set(t.project, stat);
  }
  const projectsPanel = (
    <section className="daily-panel">
      <h2>
        <Workflow />
        Project progress
      </h2>
      {d.projects.map((p) => {
        const { done, total } = progress.get(p.id) ?? { done: 0, total: 0 };
        return (
          <button className="daily-project" key={p.id} onClick={() => go("Projects", p.id)}>
            <span>{p.title} →</span>
            <small>
              {done} of {total} done
            </small>
            <progress aria-label={p.title + " completion"} max={total || 1} value={done} />
          </button>
        );
      })}
    </section>
  );
  if (!active)
    return (
      <>
        <div className="daily-empty">
          {guide}
          <div className="daily-art" aria-hidden="true">
            <District scene="workspace" seed="workspace" />
          </div>
        </div>
        {starters}
      </>
    );
  return (
    <>
      <div className="daily-lead" data-review={!!review}>
        <div className="daily-copy">
          <small>
            <span>
              {review ? <GitBranch size={15} /> : <Workflow size={15} />}
              {review
                ? "Schedule update · Needs review"
                : path.length > 1
                  ? "Next handoff"
                  : lead
                    ? "Next task"
                    : "Project"}
            </span>
            {active.title}
          </small>
          <h2>
            {review && lead ? lead.title + " may finish later" : (lead?.title ?? active.title)}
          </h2>
          {review ? (
            <p>
              {change ? (
                <>
                  Original <time dateTime={change.from}>{when(change.from)}</time>{" "}
                  <ArrowRight size={15} /> <strong>Expected {when(change.to)}</strong> ·{" "}
                </>
              ) : null}
              {review.changes.length} date {review.changes.length === 1 ? "change" : "changes"}
            </p>
          ) : lead ? (
            <p>
              {person(lead.owner)} · {lead.due ? "Due " + when(lead.due) : "No due date"}
              {path[1] ? " · Unblocks " + path[1].key : ""}
            </p>
          ) : (
            <p>
              {d.tasks.some((t) => t.project === active.id)
                ? "All tasks are complete."
                : "Add a task to start tracking progress."}
            </p>
          )}
          {review &&
            d.messages.some((m) => m.id === review.messageId && m.project === review.project) && (
              <button className="record-source" onClick={() => source(review.messageId)}>
                Open source discussion <ArrowRight size={14} />
              </button>
            )}
        </div>
        <div className="daily-links">
          <button
            className="primary"
            onClick={() =>
              review ? source(review.id) : lead ? source(lead.id) : go("Projects", active.id)
            }
          >
            {review ? "Review impact" : lead ? "Open task" : "Open project"}{" "}
            <ArrowRight size={16} />
          </button>
          {pending.length > (review ? 1 : 0) ? (
            <a href="#Approvals">All reviews ({pending.length}) →</a>
          ) : (
            lead && (
              <button onClick={() => go("Projects", active.id)}>
                View board <ArrowRight size={15} />
              </button>
            )
          )}
        </div>
        {path.length > 1 ? (
          <div className="daily-path" role="group" aria-label="Task handoff in dependency order">
            {path.map((t, i) => (
              <button
                key={t.id}
                onClick={() => source(t.id)}
                aria-label={t.key + " " + t.title + ", " + (changes.get(t.id)?.to ?? t.due)}
                title={t.title}
              >
                <Stage index={i} />
                <b>{t.key}</b>
                <span>
                  {changes.has(t.id) ? "Expected " : ""}
                  {when(changes.get(t.id)?.to ?? t.due)}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="daily-art" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <Stage key={i} index={i} />
            ))}
          </div>
        )}
      </div>
      <div className="action-strip" aria-label="Workspace shortcuts">
        <Shortcut
          index={0}
          href="#My%20tasks"
          label="My open tasks"
          count={mine.length}
          action="View tasks"
        />
        <Shortcut
          index={1}
          href="#Approvals"
          label="Pending reviews"
          count={pending.length}
          action="View approvals"
        />
        <Shortcut
          index={2}
          href="#Projects"
          label="Projects"
          count={d.projects.length}
          action="Browse projects"
        />
      </div>
      <div className="daily-grid">
        <div>
          <section className="daily-panel">
            <div className="daily-heading">
              <h2>
                <ListChecks />
                Open work
              </h2>
              <div className="daily-filter" role="group" aria-label="Assignment filter">
                <button aria-pressed={personal} onClick={() => setScope("mine")}>
                  Mine {mine.length}
                </button>
                <button aria-pressed={!personal} onClick={() => setScope("team")}>
                  Team {open.length}
                </button>
              </div>
            </div>
            {work.slice(0, 6).map((t) => {
              const waiting = t.after.some((id) => byId.has(id) && byId.get(id)?.status !== "Done");
              const state = t.status === "Blocked" ? "Blocked" : waiting ? "Waiting" : t.status;
              const Icon =
                state === "Blocked"
                  ? TriangleAlert
                  : waiting
                    ? CircleDashed
                    : state === "Doing"
                      ? CircleDot
                      : Circle;
              const owner = person(t.owner);
              return (
                <button className="daily-task" key={t.id} onClick={() => source(t.id)}>
                  <span className="daily-name">
                    <b>
                      {t.title} <ArrowRight size={14} aria-hidden />
                    </b>
                    <small>
                      {t.key} · {projects.get(t.project)?.title}
                    </small>
                  </span>
                  <span className="daily-person">
                    <AvatarCircle
                      initials={owner
                        .split(" ")
                        .map((s) => s[0])
                        .join("")
                        .slice(0, 2)}
                      size={23}
                      color="var(--ink)"
                    />
                    {owner}
                  </span>
                  <span className="daily-state" data-state={state}>
                    <Icon />
                    {state}
                  </span>
                  <span className="daily-date" data-late={!!t.due && t.due < today}>
                    {t.due === today ? "Today" : when(t.due)}
                  </span>
                </button>
              );
            })}
            {!work.length && (
              <p>
                {personal ? "No open tasks assigned to you." : "No open tasks in this workspace."}
              </p>
            )}
            <div className="daily-footer">
              <button onClick={() => go(personal ? "My tasks" : "Projects")}>
                {personal ? "My tasks" : "Projects"} <ArrowRight size={14} />
              </button>
              <button onClick={() => go("AI assistant")}>
                <Sparkles size={14} /> Ask about your work
              </button>
            </div>
          </section>
          <section className="daily-panel">
            <h2>
              <Inbox />
              Latest activity
            </h2>
            {activity}
            <a href="#Inbox" className="clarity-link">
              Open inbox · {unread} →
            </a>
          </section>
          {extras}
        </div>
        <div>
          <section className="daily-panel">
            <h2>
              {dates.length ? <GitBranch /> : <CalendarDays />}
              {dates.length ? "Days with handoffs" : "Upcoming deadlines"}
            </h2>
            {dates.map((date) => (
              <div key={date} className="daily-day">
                <small>{when(date, { weekday: "short", month: "short", day: "numeric" })}</small>
                {handoffs
                  .filter((t) => t.due === date)
                  .slice(0, 3)
                  .map((t) => (
                    <button key={t.id} onClick={() => source(t.id)}>
                      <span>
                        <strong>{t.title}</strong> · {person(t.owner)}
                        <small>
                          {t.key} → {next.get(t.id)![0]!.key}
                          {next.get(t.id)!.length > 1 ? " +" + (next.get(t.id)!.length - 1) : ""}
                        </small>
                      </span>
                      <ArrowRight size={15} />
                    </button>
                  ))}
              </div>
            ))}
            {!dates.length &&
              due.map((t) => (
                <button key={t.id} className="line" onClick={() => source(t.id)}>
                  {t.title}
                  <small>{when(t.due)}</small>
                </button>
              ))}
            {!dates.length && !due.length && <p>Set a due date to see deadlines here.</p>}
            <div className="daily-footer">
              <button onClick={() => go("Calendar")}>
                <CalendarDays size={15} /> Open calendar
              </button>
            </div>
          </section>
          {projectsPanel}
          {guide}
        </div>
      </div>
    </>
  );
}
