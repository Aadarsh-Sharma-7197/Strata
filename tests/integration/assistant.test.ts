import { it, expect, vi, afterEach } from "vitest";
import { empty, apply } from "../../apps/web/src/lib/team";
import { answer, sources } from "../../apps/web/src/lib/answers";
const actor = { name: "Pat", id: "source-test", role: "owner" };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("does not contact a model with no related records", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await answer(empty(), "Budget", actor.id)).links).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});
it("checks answer excerpts against the selected records", async () => {
  const data = empty();
  const id = apply(data, { kind: "project", title: "Checkout", body: "Wait for QA" }, actor, [
    actor,
  ]);
  expect(sources(data, "Checkout")[0]?.id).toBe(id);
  vi.stubEnv("GEMINI_MODEL", "local-contract-check");
  const reply = (quote: string) =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ text: "QA first", citations: [{ id, quote }] }) }],
          },
        },
      ],
    });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(reply("Wait for QA"))
      .mockResolvedValueOnce(reply("invented quote")),
  );
  expect((await answer(data, "Checkout", actor.id)).links).toEqual([{ id, quote: "Wait for QA" }]);
  expect((await answer(data, "Checkout", actor.id)).links).toEqual([]);
});
it("admin revision requires a separate decision and rejection preserves the original schedule", () => {
  const d = empty(),
    project = apply(
      d,
      { kind: "project", title: "App", plan: [{ title: "QA", due: "2027-03-10" }] },
      actor,
      [actor],
    );
  const task = d.tasks[0]!;
  const id = apply(
    d,
    { kind: "message", task: task.id, project, body: "Delayed by two days" },
    actor,
    [actor],
  );
  apply(d, { kind: "review", id, choice: "Revise", until: "2027-03-15" }, actor, [actor]);
  expect(d.risks[0]?.state).toBe("Pending");
  expect(d.risks[0]?.changes[0]?.to).toBe("2027-03-15");
  apply(d, { kind: "review", id, choice: "Reject" }, actor, [actor]);
  expect(task.due).toBe("2027-03-10");
  expect(d.risks[0]?.state).toBe("Rejected");
});
