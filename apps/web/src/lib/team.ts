import { imported } from "./imports";
import { z } from "zod";
import { addWorkingDays, nextWorkingDay } from "@strata/domain";
export const date = z.string().date();
const title = z.string().trim().min(1).max(200),
  body = z.string().trim().max(25000),
  id = z.string().min(1).max(120);
const fields = z.object({
  title,
  body: body.default(""),
  due: date.or(z.literal("")).default(""),
  owner: z.string().max(120).default(""),
  priority: z.enum(["Normal", "High", "Low"]).default("Normal"),
  status: z.enum(["To do", "Doing", "Blocked", "Done"]).default("To do"),
  parent: z.string().max(120).default(""),
  after: z.array(id).max(50).default([]),
});
export const command = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("project"),
    title,
    body: body.default(""),
    due: date.or(z.literal("")).default(""),
    plan: z
      .array(
        z.object({
          title,
          after: z.array(z.number().int().min(0)).default([]),
          due: date.or(z.literal("")).default(""),
        }),
      )
      .max(60)
      .default([]),
  }),
  z.object({
    kind: z.literal("editProject"),
    project: id,
    title,
    body,
    due: date.or(z.literal("")),
  }),
  z.object({ kind: z.literal("import"), project: id, items: z.array(imported).min(1).max(20) }),
  z.object({
    kind: z.literal("repo"),
    project: id,
    repo: z
      .string()
      .max(160)
      .regex(/^[\w-]+\/[\w.-]+$/)
      .refine((r) => ![".", ".."].includes(r.split("/")[1]!))
      .or(z.literal("")),
  }),
  fields.extend({ kind: z.literal("task"), id: id.optional(), project: id }),
  z.object({
    kind: z.literal("message"),
    project: id,
    task: z.string().max(120),
    body: body.min(1),
    until: date.or(z.literal("")).default(""),
  }),
  z.object({
    kind: z.literal("review"),
    id,
    choice: z.enum(["Approve", "Reject", "Revise"]),
    until: date.optional(),
  }),
  z.object({
    kind: z.literal("note"),
    id: id.optional(),
    project: id,
    title,
    body,
    type: z.enum(["Meetings", "Documents"]),
    due: date.or(z.literal("")).default(""),
    actions: z.array(title).max(40).default([]),
  }),
  z.object({ kind: z.literal("seen") }),
]);
export type Action = z.input<typeof command>;
export type Task = z.output<typeof fields> & {
  id: string;
  project: string;
  key: string;
  source?: string;
};
export type Member = { active?: boolean; id: string; name: string; role: string };
export type Project = { repo?: string; id: string; title: string; body: string; due: string };
export type Change = { id: string; from: string; to: string };
export type Risk = {
  id: string;
  project: string;
  task: string;
  body: string;
  until: string;
  state: "Pending" | "Approved" | "Rejected" | "Outdated";
  changes: Change[];
  reviewer?: string;
  decisions?: {
    actor: string;
    at: string;
    version: number;
    choice: string;
    until: string;
    changes: (Change & { title: string })[];
  }[];
  messageId: string;
};
export type Note = Project & {
  project: string;
  type: "Meetings" | "Documents";
  versions: string[];
  ref?: string;
};
export type Data = {
  version: number;
  projects: Project[];
  tasks: Task[];
  counter: number;
  messages: {
    id: string;
    actor: string;
    project: string;
    task: string;
    body: string;
    at: string;
  }[];
  notes: Note[];
  risks: Risk[];
  history: { actor: string; at: string; text: string; target: string; id: string }[];
  read: Record<string, number>;
};
export function empty(): Data {
  return {
    version: 0,
    projects: [],
    counter: 0,
    tasks: [],
    messages: [],
    notes: [],
    risks: [],
    history: [],
    read: {},
  };
}
export const calendar = { timezone: "UTC", workdays: [1, 2, 3, 4, 5], holidays: [], version: 1 };
export function schedule(tasks: Task[], root: string, until: string) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visiting = new Set<string>(),
    dates = new Map<string, string>();
  const changes: Change[] = [];
  function visit(t: Task): string {
    if (visiting.has(t.id))
      throw new Error("A task cannot wait on itself. Check the order of the linked tasks.");
    if (dates.has(t.id)) return dates.get(t.id)!;
    visiting.add(t.id);
    let due = t.due,
      moving = false;
    if (t.id === root) {
      due = until;
      moving = true;
    }
    for (const dep of t.after) {
      const prev = byId.get(dep);
      if (!prev || prev.project !== t.project) throw new Error("Select tasks in this project.");
      const next = visit(prev);
      if (next && t.status !== "Done") {
        const limit = nextWorkingDay(next, calendar);
        if (!due || due < limit) {
          due = limit;
          moving = true;
        }
      }
    }
    visiting.delete(t.id);
    if (moving && due !== t.due) changes.push({ id: t.id, from: t.due, to: due });
    dates.set(t.id, moving && due !== t.due ? due : "");
    return dates.get(t.id)!;
  }
  tasks.forEach(visit);
  return changes;
}
export function delayDate(text: string, base: string) {
  if (
    !base ||
    /\b(if|might|maybe|not|no longer|could)\b/i.test(text) ||
    !/(delay|late|slip|push(?:ed)? back|behind schedule)/i.test(text)
  )
    return "";
  const explicit = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (explicit && date.safeParse(explicit).success) return explicit > base ? explicit : "";
  const count = text
    .toLowerCase()
    .match(/\b(\d{1,3}|one|two|three|four|five) (?:working |business )?days?\b/)?.[1];
  if (!count) return "";
  const days = Number(count) || ["", "one", "two", "three", "four", "five"].indexOf(count);
  return days > 0 ? addWorkingDays(base, days, calendar) : "";
}
export function apply(data: Data, input: Action, actor: Member, members: Member[]) {
  const a = command.parse(input),
    at = new Date().toISOString(),
    key = () => crypto.randomUUID();
  let text = "",
    target = "",
    created = "";
  const find = (id: string) => data.tasks.find((t) => t.id === id);
  const make = (project: string, title: string, due = "", source = "") => {
    const task: Task = {
      ...fields.parse({ title, due }),
      project,
      id: key(),
      key: "STR-" + ++data.counter,
      owner: actor.id,
      source,
    };
    data.tasks.unshift(task);
    return task;
  };
  if ("project" in a && !data.projects.some((p) => p.id === a.project))
    throw new Error("Choose an existing project.");
  switch (a.kind) {
    case "seen":
      data.read[actor.id] = data.history.length;
      break;
    case "project": {
      const id = key();
      created = target = id;
      data.projects.unshift({ id, title: a.title, body: a.body, due: a.due });
      const tasks = a.plan.map((t) => make(id, t.title, t.due));
      tasks.forEach((t, i) => (t.after = a.plan[i]!.after.map((n) => tasks[n]?.id || "invalid")));
      schedule(tasks, "", "");
      text = "Created " + a.title + (tasks.length ? " with " + tasks.length + " tasks" : "");
      break;
    }
    case "repo": {
      if (actor.role !== "owner")
        throw Error("Only the workspace owner can authorize a recurring import.");
      target = a.project;
      data.projects.find((p) => p.id === a.project)!.repo = a.repo;
      text = a.repo
        ? "Enabled daily public GitHub import · " + a.repo
        : "Stopped daily GitHub import";
      break;
    }
    case "editProject": {
      if (!["owner", "admin"].includes(actor.role))
        throw Error("Only project administrators can edit this project.");
      const p = data.projects.find((x) => x.id === a.project)!;
      p.title = a.title;
      p.body = a.body;
      p.due = a.due;
      text = "Edited project · " + p.title;
      target = p.id;
      break;
    }
    case "task": {
      const task = a.id ? find(a.id) : make(a.project, a.title);
      if (!task || task.project !== a.project) throw new Error("Task no longer available.");
      if (a.owner && !members.some((m) => m.id === a.owner))
        throw new Error("Choose a current teammate.");
      if (a.parent) {
        const parent = find(a.parent);
        if (
          !parent ||
          parent.id === task.id ||
          parent.project !== task.project ||
          parent.parent ||
          data.tasks.some((t) => t.parent === task.id)
        )
          throw new Error("Choose a top-level task in this project.");
      }
      Object.assign(task, fields.parse(a));
      schedule(data.tasks, "", "");
      for (const r of data.risks)
        if (r.project === task.project && r.state === "Pending") r.state = "Outdated";
      created = target = task.id;
      text = (a.id ? "Updated " : "Created ") + task.key + " · " + task.title + " · " + task.status;
      break;
    }
    case "message": {
      const task = find(a.task);
      if (a.task && (!task || task.project !== a.project))
        throw new Error("Select a task in this project.");
      const id = key();
      data.messages.unshift({
        id,
        actor: actor.id,
        at,
        project: a.project,
        body: a.body,
        task: a.task,
      });
      target = id;
      text = "Posted an update" + (task ? " on " + task.key : "");
      const until = a.until || delayDate(a.body, task?.due || "");
      if (until && (!task || !task.due || until <= task.due || task.status === "Done"))
        throw new Error("Choose an open task and a date after its existing deadline.");
      if (until && task) {
        for (const r of data.risks)
          if (r.task === a.task && r.state === "Pending") r.state = "Outdated";
        created = target = key();
        data.risks.unshift({
          id: target,
          task: a.task,
          project: a.project,
          body: a.body,
          messageId: id,
          until,
          state: "Pending",
          decisions: [
            {
              actor: actor.id,
              at,
              version: data.version + 1,
              choice: "Suggested",
              until,
              changes: schedule(data.tasks, a.task, until).map((c) => ({
                ...c,
                title: find(c.id)!.title,
              })),
            },
          ],
          changes: schedule(data.tasks, a.task, until),
        });
        text = "Suggested new dates for " + task.title;
      }
      break;
    }
    case "review": {
      if (!["owner", "admin"].includes(actor.role))
        throw new Error("Ask an owner or admin to review this change.");
      const risk = data.risks.find((r) => r.id === a.id);
      if (!risk || risk.state !== "Pending")
        throw new Error("This change has already been reviewed or replaced.");
      target = a.id;
      const log = (choice: string) => {
        (risk.decisions ??= []).push({
          actor: actor.id,
          at,
          version: data.version + 1,
          choice,
          until: risk.until,
          changes: risk.changes.map((c) => ({ ...c, title: find(c.id)!.title })),
        });
      };
      if (!risk.decisions?.length) {
        const m = data.messages.find((m) => m.id === risk.messageId);
        risk.decisions = [
          {
            actor: m?.actor || actor.id,
            at: m?.at || at,
            version: 0,
            choice: "Suggested",
            until: risk.until,
            changes: risk.changes.map((c) => ({ ...c, title: find(c.id)!.title })),
          },
        ];
      }
      if (a.choice === "Revise") {
        if (!a.until || a.until <= (find(risk.task)?.due || ""))
          throw new Error("Choose a later date.");
        risk.until = a.until;
        risk.changes = schedule(data.tasks, risk.task, a.until);
      } else {
        if (a.choice === "Approve") {
          if (
            JSON.stringify(schedule(data.tasks, risk.task, risk.until)) !==
            JSON.stringify(risk.changes)
          )
            throw new Error("The schedule changed. Review a fresh suggestion.");
          for (const change of risk.changes) find(change.id)!.due = change.to;
          for (const old of data.risks)
            if (old.project === risk.project && old.state === "Pending") old.state = "Outdated";
        }
        risk.state = a.choice === "Approve" ? "Approved" : "Rejected";
        risk.reviewer = actor.id;
      }
      log(a.choice);
      text =
        (a.choice === "Revise" ? "Revised" : risk.state) +
        " dates for " +
        find(risk.task)?.title +
        " · " +
        risk.until;
      break;
    }
    case "import": {
      let count = 0;
      for (const entry of a.items) {
        if (data.notes.some((n) => n.project === a.project && n.ref === entry.ref)) continue;
        target = created = key();
        data.notes.unshift({ ...entry, id: target, project: a.project, versions: [] });
        count++;
      }
      if (!count) throw Error("All selected records were already imported.");
      text =
        "Imported " +
        count +
        " source " +
        (count === 1 ? "record" : "records") +
        " into " +
        data.projects.find((p) => p.id === a.project)!.title;
      break;
    }
    case "note": {
      const existing = data.notes.find(
        (n) => n.id === a.id && n.project === a.project && n.type === a.type,
      );
      if (a.id && !existing) throw new Error("This item is no longer available.");
      const item: Note = existing ?? {
        id: key(),
        type: a.type,
        project: a.project,
        versions: [],
        title: "",
        body: "",
        due: "",
      };
      if (!existing) data.notes.unshift(item);
      else if (item.body !== a.body) item.versions.unshift(item.body);
      item.body = a.body;
      item.title = a.title;
      item.due = a.due;
      created = target = item.id;
      for (const action of a.actions)
        if (!data.tasks.some((t) => t.source === item.id && t.title === action))
          make(a.project, action, "", item.id);
      text = (existing ? "Updated " : "Saved ") + a.title;
      break;
    }
  }
  if (text) data.history.unshift({ actor: actor.id, at, text, target, id: key() });
  data.version++;
  return created;
}
