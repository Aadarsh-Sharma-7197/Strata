import { apply, type Action, type Data, type Member, type Task } from "./team";
import { options } from "./intelligence-schedule";

export function watch(d: Data, project: string, members: Member[]) {
  const reports = d.risks.filter((r) => r.project === project && r.state === "Pending");
  return reports.slice(0, 5).map((r) => {
    const title = d.tasks.find((t) => t.id === r.task)?.title ?? "Reported delay";
    try {
      const plans = options(
        d,
        members,
        { mode: "forecast", project, task: r.task, date: r.until, risk: r.id },
        false,
      );
      const best = plans.reduce((a, b) => (a.finish <= b.finish ? a : b));
      return {
        title,
        task: r.task,
        detail:
          plans[0]!.impacts.length +
          " affected · " +
          best.name +
          " · " +
          best.finish +
          (reports.length > 1 ? " · Review conflicts first" : ""),
      };
    } catch {
      return { title, task: r.task, detail: "Review dependencies and estimates" };
    }
  });
}

export function editTask(d: Data, project: string, text: string, focus?: string) {
  const input = text
    .trim()
    .replace(/^please\s+/i, "")
    .replace(/[.!]$/, "");
  const create = input.match(/^(?:create|add) (?:a )?task (?:called |named )?(.+?)$/i);
  const rename = input.match(/^rename (.+?) to (.+)$/i);
  const state = input.match(
    /^(?:mark|set|move) (.+?) (?:as |to )?(done|completed?|doing|in progress|blocked|to do)$/i,
  );
  const priority = input.match(
    /^(?:set |change |make )(?:the )?(?:priority (?:of |for ))?(.+?) (?:to )?(high|low|normal)(?: priority)?$/i,
  );
  const duration = input.match(
    /^(?:set |change )(?:the )?duration (?:of |for )(.+?) to (\d{1,3}) (?:working )?days?$/i,
  );
  const description = input.match(
    /^(?:set|change) (?:the )?description (?:of |for )(.+?) to (.+)$/i,
  );
  const link = input.match(/^make (.+?) depend on (.+)$/i);
  const match = rename || state || priority || duration || description || link;
  if (!match && !create) return;
  if (
    !d.projects.some((p) => p.id === project) ||
    d.risks.some((r) => r.project === project && r.state === "Pending")
  )
    throw Error("Review pending schedule changes before editing tasks.");
  const tasks = d.tasks.filter((t) => t.project === project);
  function resolve(label: string) {
    const rows = tasks.filter((t) =>
      /^this task$/i.test(label)
        ? focus === t.id
        : [t.key, t.title].some((s) => s.toLowerCase() === label.toLowerCase()),
    );
    if (rows.length !== 1) throw Error("Use one exact task title or task key.");
    return rows[0]!;
  }
  const t = match ? resolve(match[1]!) : undefined;
  let patch: Partial<Task> = {};
  if (create || rename) {
    const title = (create?.[1] ?? rename![2]!).trim();
    if (tasks.some((x) => x.title.toLowerCase() === title.toLowerCase()))
      throw Error("A task already has that title.");
    patch = { title };
  } else if (state)
    patch = {
      status: (
        {
          done: "Done",
          complete: "Done",
          completed: "Done",
          doing: "Doing",
          "in progress": "Doing",
          blocked: "Blocked",
          "to do": "To do",
        } as const
      )[
        state[2]!.toLowerCase() as
          "done" | "complete" | "completed" | "doing" | "in progress" | "blocked" | "to do"
      ],
    };
  else if (priority)
    patch = {
      priority:
        priority[2]!.toLowerCase() === "high"
          ? "High"
          : priority[2]!.toLowerCase() === "low"
            ? "Low"
            : "Normal",
    };
  else if (duration) patch = { duration: Number(duration[2]) };
  else if (description) patch = { body: description[2] };
  else if (link) {
    const dep = resolve(link[2]!);
    if (t!.after.includes(dep.id)) throw Error("This dependency already exists.");
    patch = { after: [...t!.after, dep.id] };
  }
  const action: Action = { ...t, kind: "task", project, title: t?.title ?? patch.title!, ...patch };
  const field = Object.keys(patch)[0] as keyof Task;
  const labels = (v: unknown) =>
    Array.isArray(v)
      ? v.map((id) => tasks.find((x) => x.id === id)?.key).join(", ")
      : String(v ?? "");
  const before = labels(t?.[field]),
    after = labels(patch[field]);
  if (before === after) throw Error("No change is needed.");
  const copy = structuredClone(d);
  const owners = [...new Set(copy.tasks.map((x) => x.owner))].map((id) => ({
    id,
    name: id,
    role: "member",
  }));
  apply(copy, action, { id: "preview", name: "Preview", role: "owner" }, owners);
  return {
    action,
    summary: t
      ? t.key + " " + t.title + " · " + field + " · " + (before || "None") + " → " + after
      : "Create " + after + " · To do · No date",
  };
}

export function inverse(d: Data, action: Action, run: string, affected: string[] = []) {
  const taskIds = new Set<string>(affected),
    riskIds = new Set<string>();
  if (action.kind === "task" && action.id) taskIds.add(action.id);
  if (action.kind === "review") {
    riskIds.add(action.id);
    d.risks.find((r) => r.id === action.id)?.changes.forEach((c) => taskIds.add(c.id));
  }
  if (action.kind === "message")
    d.risks.filter((r) => r.task === action.task).forEach((r) => riskIds.add(r.id));
  return structuredClone({
    run,
    version: d.version + 1,
    tasks: d.tasks.filter((t) => taskIds.has(t.id)),
    risks: d.risks.filter((r) => riskIds.has(r.id)),
    counter: d.counter,
    kind: action.kind,
    firstMessage: d.messages[0]?.id ?? "",
    firstRisk: d.risks[0]?.id ?? "",
  });
}
export type Inverse = ReturnType<typeof inverse>;
export function restoreChange(d: Data, undo: Inverse, actor: Member, members: Member[]) {
  const entry = d.history[0];
  if (
    !["admin", "owner"].includes(actor.role) ||
    !entry ||
    entry.actor !== actor.id ||
    entry.id !== undo.run ||
    d.version !== undo.version
  )
    throw Error("The workspace changed. Undo is no longer safe.");
  for (const original of undo.tasks) {
    if (original.owner && !members.some((m) => m.id === original.owner))
      throw Error("The previous owner is no longer a member.");
  }
  if (undo.kind === "note" || undo.kind === "task") {
    const added = d.counter - undo.counter;
    if (added < 0 || added > 12) throw Error("Unexpected task count.");
    d.tasks.splice(0, added);
  }
  if (undo.kind === "message") {
    if (d.messages[0]?.id !== undo.firstMessage) d.messages.shift();
    if (d.risks[0]?.id !== undo.firstRisk) d.risks.shift();
  }
  d.tasks = d.tasks.map((t) => undo.tasks.find((old) => old.id === t.id) ?? t);
  d.risks = d.risks.map((r) => undo.risks.find((old) => old.id === r.id) ?? r);
  d.history.unshift({
    id: crypto.randomUUID(),
    actor: actor.id,
    at: new Date().toISOString(),
    target: entry.target,
    text: "Reverted assistant change · " + entry.text,
  });
  d.version++;
  return entry.target;
}
