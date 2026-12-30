import type { Task } from "./team";

export function dependencyMap(tasks: Task[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const next = new Map(tasks.map((t) => [t.id, [] as string[]]));
  const parents = new Map(
    tasks.map((t) => [
      t.id,
      [...new Set(t.after)].filter((id) => byId.get(id)?.project === t.project),
    ]),
  );
  const degree = new Map<string, number>();
  for (const [id, list] of parents) {
    degree.set(id, list.length);
    for (const parent of list) next.get(parent)!.push(id);
  }
  const order = tasks.filter((t) => !degree.get(t.id)).map((t) => t.id);
  const depth = new Map<string, number>();
  for (const id of order) {
    for (const child of next.get(id)!) {
      depth.set(child, Math.max(depth.get(child) || 0, (depth.get(id) || 0) + 1));
      degree.set(child, degree.get(child)! - 1);
      if (!degree.get(child)) order.push(child);
    }
  }
  function trace(id: string, reverse = false) {
    const links = reverse ? parents : next;
    const found = new Set<string>([id]);
    for (const from of found) for (const to of links.get(from) || []) found.add(to);
    found.delete(id);
    return found;
  }
  return { byId, parents, next, order, depth, trace };
}
