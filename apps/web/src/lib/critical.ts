import { dependencyMap } from "./dependency-map";
import type { Task } from "./team";

// Remaining effort, unlimited parallelism, finish-to-start links and weekdays only.
export function criticalPath(tasks: Task[]) {
  const graph = dependencyMap(tasks.filter((t) => t.status !== "Done"));
  const { order, byId, next, parents } = graph;
  const ranges = new Map<string, { start: number; end: number; float: number }>();
  let length = 0;
  for (const id of order) {
    const start = parents.get(id)!.reduce((max, p) => Math.max(max, ranges.get(p)!.end), 0);
    const end = start + (byId.get(id)!.duration ?? 1);
    ranges.set(id, { start, end, float: 0 });
    length = Math.max(length, end);
  }
  for (const id of [...order].reverse()) {
    const r = ranges.get(id)!;
    r.float =
      next.get(id)!.reduce((limit, child) => {
        const c = ranges.get(child)!;
        return Math.min(limit, c.start + c.float);
      }, length) - r.end;
  }
  return { ...graph, length, ranges };
}
export function workingDate(today: string, offset: number) {
  const d = new Date(today + "T12:00:00Z");
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + offset + 2 * Math.floor((d.getUTCDay() - 1 + offset) / 5));
  return d.toISOString().slice(0, 10);
}
