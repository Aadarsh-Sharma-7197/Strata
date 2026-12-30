import { expect, it } from "vitest";
import { dependencyMap } from "../../apps/web/src/lib/dependency-map";
import type { Task } from "../../apps/web/src/lib/team";
const task = (id: string, after: string[] = [], project = "p") => ({ id, after, project }) as Task;
it("layers branches and joins once and isolates unrelated tasks", () => {
  const graph = dependencyMap([
    task("end", ["a", "b", "root"]),
    task("a", ["root"]),
    task("b", ["root", "root"]),
    task("root"),
    task("other"),
    task("foreign", ["root"], "q"),
  ]);
  expect(graph.depth.get("end")).toBe(2);
  expect(graph.trace("root")).toEqual(new Set(["a", "b", "end"]));
  expect(graph.trace("end", true)).toEqual(new Set(["a", "b", "root"]));
  expect(graph.trace("other").size).toBe(0);
});
it("traces 4096 linked tasks without recursion", () => {
  const graph = dependencyMap(
    Array.from({ length: 4096 }, (_, i) => task(String(i), i ? [String(i - 1)] : [])),
  );
  expect(graph.trace("0").size).toBe(4095);
  expect(graph.depth.get("4095")).toBe(4095);
});
