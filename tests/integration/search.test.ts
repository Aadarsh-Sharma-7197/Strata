import { it, expect } from "vitest";
import { duplicates, rank } from "../../apps/web/src/lib/retrieval";
import { empty, apply } from "../../apps/web/src/lib/team";
it("ranks related terms and keeps unrelated tasks out", () => {
  const d = empty(),
    actor = { role: "owner", id: "1", name: "A" };
  apply(
    d,
    {
      kind: "project",
      title: "App",
      plan: ["Fix login bug", "Resolve authentication error", "Prepare roadmap"].map((title) => ({
        title,
      })),
    },
    actor,
    [actor],
  );
  expect(duplicates(d.tasks)).toHaveLength(1);
  expect(rank(d.tasks, "signin defect")).toHaveLength(2);
  expect(rank(d.tasks, "roadmap")[0]?.title).toBe("Prepare roadmap");
  expect(rank(d.tasks, "")).toHaveLength(0);
});
