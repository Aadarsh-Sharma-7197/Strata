import { useState } from "react";
import {
  previewRecovery,
  type Task,
  type Risk,
  type Member,
  type Data,
  type Strategy,
  type Action,
} from "../lib/team";
import { criticalPath, workingDate } from "../lib/critical";
import { AskGemini } from "./ask-gemini";
export function Planner({
  risk,
  tasks,
  members,
  admin,
  save,
  url,
  ai,
  source,
}: {
  risk: Risk;
  tasks: Task[];
  members: Member[];
  admin: boolean;
  save: (a: Action) => void;
  url: string;
  ai: boolean;
  source: (id: string) => void;
}) {
  const list = tasks.filter((t) => t.project === risk.project);
  const root = list.find((t) => t.id === risk.task)!;
  const affected = new Set(risk.changes.map((c) => c.id));
  const [key, pick] = useState(""),
    [owner, assign] = useState("");
  const task =
    list.find((t) => t.id === key && affected.has(t.id)) ??
    list.find((t) => t.id !== risk.task && affected.has(t.id)) ??
    root;
  const other = members.filter((m) => m.id !== task.owner);
  const delegate = other.find((m) => m.id === owner) ?? other[0];
  const options: Strategy[] = [
    { mode: "parallel", task: task.id },
    { mode: "defer", task: task.id },
  ];
  if (delegate) options.push({ mode: "delegate", task: task.id, owner: delegate.id });
  const baseline = new Map(risk.changes.map((c) => [c.id, c.to]));
  const last = list
    .filter((t) => t.status !== "Done")
    .map((t) => baseline.get(t.id) ?? t.due)
    .sort()
    .at(-1);
  const variants = options.flatMap((o) => {
    try {
      return [{ ...previewRecovery(list, risk, o, members), option: o }];
    } catch {
      return [];
    }
  });
  return (
    <details className="recovery">
      <summary>Compare recovery plans</summary>
      <p>
        Why this was suggested · {root.key} moves from {root.due} to {risk.until}.{" "}
        {risk.body.toLowerCase().includes(root.key.toLowerCase())
          ? "Matched directly from the task key mentioned in the message."
          : "Please confirm this is the right task in the linked discussion."}{" "}
        Dates follow connected tasks across weekdays. The reported delay is not yet confirmed.
      </p>
      <strong>Accept delay · last dated work {last}</strong>
      <label>
        Review affected work
        <select value={task.id} onChange={(e) => pick(e.target.value)}>
          {list
            .filter((t) => affected.has(t.id))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
        </select>
      </label>
      {delegate && (
        <label>
          Alternative owner
          <select value={delegate.id} onChange={(e) => assign(e.target.value)}>
            {other.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {variants.map((v) => (
        <article key={v.option.mode}>
          <b>
            {v.option.mode === "defer"
              ? "Reduce scope"
              : v.option.mode === "parallel"
                ? "Run in parallel"
                : "Reassign"}{" "}
            · {v.finish}
          </b>
          <p>{v.reason}</p>
          {v.changes.map((c) => (
            <small key={c.id}>
              {list.find((t) => t.id === c.id)?.title} · {c.from || "Undated"} → {c.to || "Undated"}
              <br />
            </small>
          ))}
          {admin && (
            <button
              onClick={() =>
                save({ kind: "review", id: risk.id, choice: "Approve", strategy: v.option })
              }
            >
              Approve {v.option.mode} plan
            </button>
          )}
        </article>
      ))}
      {!variants.length && (
        <p>No safe alternative here. Review the original proposal or revise its date.</p>
      )}
      {ai && (
        <AskGemini
          url={url}
          source={source}
          question={(
            "Review delivery risk for " +
            root.key +
            " " +
            root.title +
            ". Which recovery option has supporting evidence? " +
            variants.map((v) => v.reason + " Finish " + v.finish).join(" ")
          ).slice(0, 500)}
        />
      )}
    </details>
  );
}
export function Intelligence({
  data,
  today,
  person,
  source,
}: {
  data: Data;
  today: string;
  person: (id: string) => string;
  source: (id: string) => void;
}) {
  const groups = new Map<string, Task[]>(),
    loads = new Map<string, number>();
  for (const t of data.tasks)
    if (t.status !== "Done") {
      const group = groups.get(t.project) ?? [];
      group.push(t);
      groups.set(t.project, group);
      loads.set(t.owner, (loads.get(t.owner) || 0) + (t.duration ?? 1));
    }
  const decisions = data.risks.filter((r) => r.reviewer).slice(0, 4);
  return (
    <section>
      <h2>Delivery outlook</h2>
      <div className="outlook">
        {data.projects.map((p) => {
          const tasks = groups.get(p.id) ?? [],
            plan = criticalPath(tasks),
            finish = workingDate(today, Math.max(plan.length - 1, 0));
          const urgent = tasks.filter(
            (t) => t.status === "Blocked" || (t.due && t.due < today),
          ).length;
          const critical = plan.order.filter((id) => !plan.ranges.get(id)?.float);
          const issue = data.risks.find((r) => r.project === p.id && r.state === "Pending");
          return (
            <button key={p.id} onClick={() => source(issue?.id || p.id)}>
              <small>
                {issue
                  ? "Approval pending"
                  : urgent || (p.due && finish > p.due && tasks.length)
                    ? "At risk"
                    : tasks.length
                      ? "Active"
                      : "No open tasks"}
              </small>
              <b>{p.title}</b>
              <span>
                {tasks.length
                  ? critical.length + " key tasks · earliest " + finish
                  : "No time estimates yet"}
              </span>
              <span>
                {issue
                  ? "Review " + issue.changes.length + " suggested dates"
                  : urgent
                    ? "Check " + urgent + " blocked or overdue tasks"
                    : tasks.length
                      ? "See key tasks"
                      : "Open project"}{" "}
                ↗
              </span>
            </button>
          );
        })}
      </div>
      <h2>Remaining workload</h2>
      {[...loads]
        .sort((a, b) => b[1] - a[1])
        .map(([id, days]) => (
          <div className="line" key={id}>
            {person(id)}
            <span>{days} working days</span>
          </div>
        ))}
      {!loads.size && <p>Estimates appear when the team adds tasks.</p>}
      {decisions.length > 0 && <h2>Recent decisions</h2>}
      {decisions.map((r) => (
        <button className="line" key={r.id} onClick={() => source(r.id)}>
          {r.state} · {r.changes.length} dates · {person(r.reviewer!)}
        </button>
      ))}
    </section>
  );
}
