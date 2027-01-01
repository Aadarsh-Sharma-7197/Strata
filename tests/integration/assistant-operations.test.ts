import { it, expect } from "vitest";
import { apply, empty, type Member } from "../../apps/web/src/lib/team";
import {
  editTask,
  watch,
  inverse,
  restoreChange,
} from "../../apps/web/src/lib/assistant-operations";
const owner: Member = { id: "one", role: "owner", name: "One" },
  members = [owner];
function fixture() {
  const d = empty(),
    project = apply(d, { kind: "project", title: "Release" }, owner, members),
    task = apply(d, { kind: "task", title: "API", project, due: "2027-03-08" }, owner, members);
  return { d, project, task };
}
it.each([
  "Set API to high priority",
  "Mark API done",
  "Rename API to Platform",
  "Set duration of API to 3 days",
  "Set description of API to Retry",
  "Create task Follow up",
])("previews and reverts %s", (text) => {
  const { d, project } = fixture(),
    before = structuredClone(d.tasks);
  const action = editTask(d, project, text)!.action;
  expect(d.tasks).toEqual(before);
  const undo = inverse(d, action, "run");
  apply(d, action, owner, members);
  d.history[0]!.id = "run";
  expect(d.tasks).not.toEqual(before);
  expect(() => restoreChange(d, undo, { ...owner, role: "member" }, members)).toThrow();
  restoreChange(d, undo, owner, members);
  expect(d.tasks).toEqual(before);
  expect(() => restoreChange(d, undo, owner, members)).toThrow();
});
it("replans from new reports without committing and rejects conflicting edits", () => {
  const { d, project, task } = fixture();
  apply(d, { kind: "message", project, task, body: "Delayed by two days." }, owner, members);
  const before = structuredClone(d);
  expect(watch(d, project, members)[0]?.detail).toContain("2027-03-10");
  expect(() => editTask(d, project, "mark API done")).toThrow();
  expect(d).toEqual(before);
});
it("restores a reviewed schedule and refuses a later board version", () => {
  const { d, project, task } = fixture();
  const id = apply(
    d,
    { kind: "message", project, task, body: "Delayed by two days." },
    owner,
    members,
  );
  const before = structuredClone(d);
  const action = { kind: "review", id, choice: "Approve" } as const;
  const undo = inverse(d, action, "run");
  apply(d, action, owner, members);
  d.history[0]!.id = "run";
  expect(d.tasks[0]?.due).toBe("2027-03-10");
  expect(() => restoreChange({ ...d, version: d.version + 1 }, undo, owner, members)).toThrow();
  restoreChange(d, undo, owner, members);
  expect(d.tasks).toEqual(before.tasks);
  expect(d.risks).toEqual(before.risks);
  expect(d.history[1]?.id).toBe("run");
});
it("refuses ambiguity and cycles", () => {
  const { d, project } = fixture();
  expect(() => editTask(d, project, "make API depend on API")).toThrow();
  apply(d, { kind: "task", project, title: "API" }, owner, members);
  expect(() => editTask(d, project, "mark API done")).toThrow();
  expect(editTask(d, project, "what if we mark API done?")).toBeUndefined();
});
