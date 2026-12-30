import { it, expect } from "vitest";
import { criticalPath, workingDate } from "../../apps/web/src/lib/critical";
import type { Task } from "../../apps/web/src/lib/team";
it("finds slack at a join and skips weekends", () => {
  const p = criticalPath([
    { id: "a", duration: 3, after: [] },
    { id: "b", duration: 1, after: [] },
    { id: "c", after: ["a", "b"] },
    { id: "d", status: "Done", after: [] },
  ] as Task[]);
  expect(p.length).toBe(4);
  expect(p.ranges.get("b")?.float).toBe(2);
  expect(p.ranges.get("a")?.float).toBe(0);
  expect(workingDate("2027-03-05", 1)).toBe("2027-03-08");
});
