import { addWorkingDays } from "@strata/domain";
import { schedule, calendar, type Data, type Task } from "./team";
export function simulate(tasks: Task[], id: string, days: number) {
  const root = tasks.find((t) => t.id === id);
  if (!root?.due || root.status === "Done" || !Number.isInteger(days) || days < 1 || days > 15)
    throw Error("Choose a dated open task and a delay of 1–15 days.");
  const until = addWorkingDays(root.due, days, calendar);
  const changes = schedule(tasks, id, until);
  const dates = new Map(changes.map((c) => [c.id, c.to]));
  const active = tasks.filter((t) => t.status !== "Done");
  const last = (xs: string[]) => xs.sort().at(-1) || "";
  const before = last(active.map((t) => t.due)),
    after = last(active.map((t) => dates.get(t.id) || t.due));
  const links = new Map(tasks.map((t) => [t.id, t]));
  return {
    until,
    before,
    after,
    unchanged: active.length - changes.length,
    changes: changes.map((c) => {
      const t = links.get(c.id)!;
      const reason = t.after
        .filter((x) => dates.has(x))
        .sort((a, b) => dates.get(b)!.localeCompare(dates.get(a)!))[0];
      return { ...c, title: t.title, reason: reason ? links.get(reason)?.title : "Reported delay" };
    }),
  };
}
export function loadByDay(tasks: Task[]) {
  const groups = new Map<string, Task[]>();
  for (const t of tasks)
    if (t.status !== "Done" && t.owner && t.due) {
      const key = t.owner + "/" + t.due;
      const list = groups.get(key) || [];
      list.push(t);
      groups.set(key, list);
    }
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .sort((a, b) => a[0]!.due.localeCompare(b[0]!.due));
}
export function digest(d: Data, now: number) {
  const week = d.history.filter(
    (h) =>
      now - Date.parse(h.at) >= 0 && now - Date.parse(h.at) < 7 * 86400000 && h.actor !== "system",
  );
  const open = d.tasks.filter((t) => t.status !== "Done"),
    blocked = open.filter((t) => t.status === "Blocked");
  const pending = d.risks.filter((r) => r.state === "Pending");
  const collisions = loadByDay(open);
  const metrics = [
    week.length + " changes this week",
    open.length + " open tasks",
    blocked.length + " marked blocked",
    pending.length + " awaiting review",
    collisions.length + " deadline clusters",
  ];
  const privateIds = new Set(
    d.notes
      .filter((n) => n.ref?.startsWith("gmail:") || n.ref?.startsWith("calendar:"))
      .map((n) => n.id),
  );
  const sources = [
    ...pending.map((x) => ({ id: x.id, text: "Pending: " + x.body })),
    ...blocked.map((t) => ({ id: t.id, text: "Blocked: " + t.title })),
    ...week.filter((h) => !privateIds.has(h.target)).map((h) => ({ id: h.target, text: h.text })),
  ];
  return { metrics, sources: [...new Map(sources.map((s) => [s.id, s])).values()].slice(0, 6) };
}
