import { z } from "zod";
import { addWorkingDays, diffWorkingDays, isWorkingDay } from "@strata/domain";
import {
  calendar,
  schedule,
  previewRecovery,
  type Data,
  type Member,
  type Risk,
  type Action,
  type Task,
  type Strategy,
} from "./team";
import { criticalPath } from "./critical";
const id = z.string().min(1).max(120);
export const scenario = z
  .object({
    project: id,
    task: id,
    date: z.string().date(),
    risk: id.optional(),
    mode: z.enum(["forecast", "defer", "delegate"]),
    target: id.optional(),
    owner: id.optional(),
  })
  .strict();
export type Scenario = z.infer<typeof scenario>;
export function projectGraph(data: Data, id: string) {
  const project = data.projects.find((p) => p.id === id);
  if (!project) throw Error("Choose an accessible project.");
  const tasks = data.tasks.filter((t) => t.project === id);
  if (tasks.length > 2000) throw Error("Open the project board to inspect this large schedule.");
  const graph = criticalPath(tasks);
  if (graph.order.length !== graph.byId.size) throw Error("Review the dependency cycle first.");
  return { project, tasks, graph };
}
function latest(tasks: Task[], dates: Map<string, string>) {
  return tasks.reduce((max, t) => {
    const date = dates.get(t.id) ?? t.due;
    return t.status !== "Done" && date > max ? date : max;
  }, "");
}
export function simulate(data: Data, members: Member[], input: Scenario) {
  const s = scenario.parse(input),
    { project, tasks, graph } = projectGraph(data, s.project);
  const root = graph.byId.get(s.task);
  if (
    !root?.due ||
    s.date <= root.due ||
    !isWorkingDay(s.date, calendar) ||
    Number(s.date.slice(0, 4)) - Number(root.due.slice(0, 4)) > 3
  )
    throw Error("Select an open task and a later weekday within the planning horizon.");
  const existing = data.risks.find(
    (r) =>
      r.project === s.project && r.id === s.risk && r.task === root.id && r.state === "Pending",
  );
  if (s.risk && !existing) throw Error("The report has changed. Investigate again.");
  if (!existing && data.risks.some((r) => r.task === root.id && r.state === "Pending"))
    throw Error("Select the current report.");
  const changes = schedule(tasks, root.id, s.date);
  if (changes.length > 100) throw Error("Use the board to review this large change set.");
  const risk: Risk = {
    id: "",
    task: root.id,
    project: s.project,
    body: "",
    until: s.date,
    state: "Pending",
    messageId: "",
    changes,
  };
  let strategy: Strategy | undefined;
  if (s.mode !== "forecast") {
    if (!existing || !s.target) throw Error("Choose a reported delay first.");
    if (s.mode === "defer") {
      if (graph.byId.get(s.target)?.priority !== "Low")
        throw Error("Confirm that the optional deliverable is low priority.");
      strategy = { mode: "defer", task: s.target };
    } else strategy = { mode: "delegate", task: s.target, owner: s.owner ?? "" };
  }
  const recovery = strategy ? previewRecovery(tasks, risk, strategy, members) : null;
  const rows = recovery?.changes ?? changes;
  const adjusted = new Map(rows.map((c) => [c.id, c.to]));
  const baseline = latest(tasks, new Map()),
    finish = latest(tasks, adjusted);
  const deadline = project.due;
  const difference = (a: string, b: string) =>
    a && b && Math.abs(+a.slice(0, 4) - +b.slice(0, 4)) < 5
      ? diffWorkingDays(a, b, calendar)
      : null;
  const complete = tasks.every((t) => t.status === "Done" || t.due);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const impacts = rows.map((c) => {
    const t = graph.byId.get(c.id)!;
    const owner =
      strategy?.mode === "delegate" && strategy.task === c.id ? strategy.owner : t.owner;
    return {
      ...c,
      title: t.title,
      key: t.key,
      owner,
      previousOwner: t.owner,
      who: names.get(t.owner) ?? "Unassigned",
      next: names.get(owner) ?? "Unassigned",
      direct: t.id === root.id,
      after: t.after.filter((id) => adjusted.has(id)),
      days: difference(c.from, c.to),
      status: t.status,
    };
  });
  const inferred = impacts.some((c) => !c.direct && !graph.byId.get(c.id)?.duration);
  const conflict = data.risks.some(
    (r) => r.state === "Pending" && r.project === s.project && r.id !== existing?.id,
  );
  const name =
    s.mode === "delegate"
      ? "Share the handoff"
      : s.mode === "defer"
        ? "Defer optional scope"
        : "Keep scope and owners";
  return {
    input: s,
    name,
    version: data.version,
    project: project.title,
    baseline,
    deadline,
    finish,
    delta: difference(baseline, finish),
    late: difference(deadline, finish),
    complete,
    impacts,
    inferred,
    conflict,
    reason:
      recovery?.reason ??
      "Keep all prerequisites and reflect the later finish. No ownership changes.",
    caution:
      s.mode === "defer"
        ? "Requires scope agreement. The deferred task stays open without a deadline."
        : s.mode === "delegate"
          ? "Confirm availability and handover effort. Reassignment alone does not save time."
          : "Confirm the new estimate and inform downstream owners.",
    ...(strategy ? { strategy } : {}),
  };
}
export type Plan = ReturnType<typeof simulate>;
export function options(data: Data, members: Member[], s: Scenario, noTransfer: boolean) {
  const base = simulate(data, members, {
    project: s.project,
    task: s.task,
    date: s.date,
    risk: s.risk,
    mode: "forecast",
  });
  const list = [base];
  if (!s.risk) return list;
  const tasks = data.tasks.filter((t) => t.project === s.project),
    assigned = new Map<string, number>();
  for (const t of tasks)
    if (t.status !== "Done") assigned.set(t.owner, (assigned.get(t.owner) ?? 0) + 1);
  const leaf = tasks.find(
    (t) =>
      t.priority === "Low" &&
      t.id !== s.task &&
      base.impacts.some((i) => i.id === t.id) &&
      !tasks.some((c) => c.after.includes(t.id)),
  );
  if (leaf) list.push(simulate(data, members, { ...base.input, mode: "defer", target: leaf.id }));
  const handoff =
    base.impacts.find((i) => !i.direct && i.owner && i.id !== leaf?.id) ??
    base.impacts.find((i) => !i.direct && i.owner);
  const helper = members
    .filter((m) => m.id !== handoff?.owner)
    .sort(
      (a, b) => (assigned.get(a.id) ?? 0) - (assigned.get(b.id) ?? 0) || a.id.localeCompare(b.id),
    )[0];
  if (
    !noTransfer &&
    handoff &&
    helper &&
    (assigned.get(helper.id) ?? 0) < (assigned.get(handoff.owner) ?? 0)
  )
    list.push(
      simulate(data, members, {
        ...base.input,
        mode: "delegate",
        target: handoff.id,
        owner: helper.id,
      }),
    );
  return list;
}
export function decision(
  data: Data,
  members: Member[],
  actor: Member,
  plan: Plan,
  choice: "Approve" | "Reject",
): Action {
  if (!["owner", "admin"].includes(actor.role)) throw Error("An owner or admin must decide.");
  const { input: s } = plan;
  if (!s.risk || plan.conflict || plan.version !== data.version)
    throw Error("Refresh the pending review first.");
  const check = simulate(data, members, s);
  if (JSON.stringify(check) !== JSON.stringify(plan))
    throw Error("The preview changed. Recalculate first.");
  return {
    kind: "review",
    id: s.risk,
    choice,
    ...(choice === "Approve" ? { until: s.date, strategy: check.strategy } : {}),
  };
}
export function confirmed(data: Data, plan: Plan, actor: string, choice: "Approve" | "Reject") {
  const r = data.risks.find((r) => r.id === plan.input.risk && r.reviewer === actor);
  return (
    !!r &&
    r.decisions?.some((log) => log.version === plan.version + 1 && log.actor === actor) &&
    (choice === "Reject"
      ? r.state === "Rejected"
      : r.state === "Approved" &&
        plan.impacts.every((c) =>
          data.tasks.some(
            (t) =>
              t.project === plan.input.project &&
              t.id === c.id &&
              t.due === c.to &&
              t.owner === c.owner,
          ),
        ))
  );
}
export function parseFinish(text: string, today: string, base: string) {
  const explicit = text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  if (explicit) return explicit;
  const day = text
    .toLowerCase()
    .match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)?.[1];
  const d = new Date(today + "T12:00:00Z");
  if (day || /tomorrow/i.test(text)) {
    const offset = day
      ? (["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(
          day,
        ) -
          d.getUTCDay() +
          7) %
          7 || 7
      : 1;
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  }
  const days = text
    .match(/\b(\d{1,2}|one|two|three|four|five) (?:working |business )?days?\b/i)?.[1]
    ?.toLowerCase();
  return days && base
    ? addWorkingDays(
        base,
        Number(days) || ["", "one", "two", "three", "four", "five"].indexOf(days),
        calendar,
      )
    : "";
}
