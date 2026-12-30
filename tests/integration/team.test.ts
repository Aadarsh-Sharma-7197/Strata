import { describe, it, expect } from "vitest";
import { empty, apply, delayDate } from "../../apps/web/src/lib/team";
const owner = { name: "Ada", role: "owner", id: "a" },
  member = { name: "Jo", role: "member", id: "b" },
  members = [owner, member];
function create() {
  const data = empty();
  const project = apply(
    data,
    {
      kind: "project",
      title: "Launch",
      plan: [
        { title: "API", due: "2027-03-08" },
        { title: "QA", due: "2027-03-09", after: [0] },
        { title: "Copy", due: "2027-03-09" },
      ],
    },
    owner,
    members,
  );
  return { data, project, api: data.tasks[2]!, qa: data.tasks[1]! };
}
describe("Personal team boards", () => {
  it("requires approval and leaves independent work alone", () => {
    const { data, project, api, qa } = create();
    const id = apply(
      data,
      { kind: "message", project, task: api.id, body: "Delayed by two days" },
      member,
      members,
    );
    expect(qa.due).toBe("2027-03-09");
    const approval = { kind: "review", id, choice: "Approve" } as const;
    expect(() => apply(data, approval, member, members)).toThrow();
    apply(data, approval, owner, members);
    expect(qa.due).toBe("2027-03-11");
    expect(data.tasks[0]?.due).toBe("2027-03-09");
    expect(() => apply(data, approval, owner, members)).toThrow();
    expect(data.history[0]?.actor).toBe("a");
  });
  it("rejects cycles and foreign work", () => {
    const { data, api, qa } = create();
    expect(() => apply(data, { ...api, kind: "task", after: [qa.id] }, owner, members)).toThrow();
    expect(() =>
      apply(data, { kind: "task", title: "Orphan", project: "outside" }, owner, members),
    ).toThrow();
  });
  it("respects uncertainty and weekends", () => {
    expect(delayDate("If delayed by two days", "2027-03-12")).toBe("");
    expect(delayDate("Delayed by two days", "2027-03-12")).toBe("2027-03-16");
  });
  it("keeps meeting follow ups distinct on repeated saves", () => {
    const { data, project } = create();
    const a = {
      kind: "note",
      type: "Meetings",
      title: "Retro",
      body: "Do it",
      project,
      actions: ["Write notes"],
    } as const;
    const id = apply(data, { ...a, actions: [...a.actions] }, member, members);
    apply(data, { ...a, id, actions: [...a.actions] }, member, members);
    expect(data.tasks.filter((t) => t.source === id)).toHaveLength(1);
  });
});

import { simulate, loadByDay, digest } from "../../apps/web/src/lib/insights";
it("replays the same what-if scenario as approval without touching the schedule", () => {
  const { data, api, qa } = create(),
    before = JSON.stringify(data);
  const scene = simulate(data.tasks, api.id, 2);
  expect(scene.changes[1]?.reason).toBe("API");
  expect(scene.unchanged).toBe(1);
  expect(scene.after).toBe("2027-03-11");
  expect(JSON.stringify(data)).toEqual(before);
  expect(loadByDay(data.tasks)).toHaveLength(1);
  expect(digest(data, Date.now()).sources.length).toBe(1);
  qa.due = "2027-03-20";
  expect(simulate(data.tasks, api.id, 2).changes).toHaveLength(1);
});
it("keeps launch targets under manager control", () => {
  const { data, project } = create(),
    edit = {
      kind: "editProject",
      project,
      title: "Beta",
      body: "Invite only",
      due: "2027-03-10",
    } as const;
  expect(() => apply(data, edit, member, members)).toThrow();
  apply(data, edit, owner, members);
  expect(data.projects[0]?.due).toBe(edit.due);
});
it("archives each decision with a dated task snapshot", () => {
  const { data, project, api } = create();
  const id = apply(
    data,
    { kind: "message", project, task: api.id, body: "Delayed by two days" },
    member,
    members,
  );
  apply(data, { kind: "review", id, choice: "Revise", until: "2027-03-12" }, owner, members);
  apply(data, { kind: "review", id, choice: "Approve" }, owner, members);
  expect(data.risks[0]?.decisions?.map((e) => e.choice)).toEqual([
    "Suggested",
    "Revise",
    "Approve",
  ]);
  expect(data.risks[0]?.decisions?.[0]?.until).toBe("2027-03-10");
  expect(() => apply(data, { kind: "repo", project, repo: "org/site" }, member, members)).toThrow();
  apply(data, { kind: "repo", project, repo: "org/site" }, owner, members);
  expect(data.projects[0]?.repo).toBe("org/site");
});

it("finds a delay from project chat without a selected task and proposes downstream changes", () => {
  const { data, project, api, qa } = create();
  for (const body of [
    "API might slip by two days",
    "No delay of two days on API",
    "API is delayed by two days?",
    "API and Copy delayed by two days",
    "API latest release in two days",
  ]) {
    apply(data, { kind: "message", project, task: "", body }, member, members);
  }
  expect(data.risks).toHaveLength(0);
  const id = apply(
    data,
    { kind: "message", project, task: "", body: "The API is delayed by two days" },
    member,
    members,
  );
  expect(data.risks[0]?.changes.map((c) => c.id)).toEqual([api.id, qa.id]);
  expect(qa.due).toBe("2027-03-09");
  apply(data, { kind: "review", id, choice: "Approve" }, owner, members);
  expect(qa.due).toBe("2027-03-11");
  apply(
    data,
    { kind: "message", project, task: "", body: api.key + " is slipping by one day" },
    member,
    members,
  );
  expect(data.risks[0]?.state).toBe("Pending");
});
import { parseMeetingTranscript } from "@strata/ai";
it("preserves action and decision labels and rejects tentative statements", () => {
  const result = parseMeetingTranscript(
    "Decision: Ship on Friday.\nAction: Review the API.\nSam: I'll draft the release notes.\nLee: Have we decided?\nLee: I will not own QA.",
  );
  expect(result.decisions).toHaveLength(1);
  expect(result.actions).toHaveLength(2);
  expect(result.actions[0]?.proposedOwnerName).toBeNull();
  expect(result.actions[1]?.proposedOwnerName).toBe("Sam");
});

it.each(["parallel", "delegate", "defer"] as const)(
  "recalculates and audits %s only after manager approval",
  (mode) => {
    const { data, project, api, qa } = create();
    const id = apply(
      data,
      { kind: "message", project, task: api.id, body: "Delayed by two days" },
      member,
      members,
    );
    const before = structuredClone(data.tasks);
    const strategy =
      mode === "delegate" ? { mode, task: qa.id, owner: member.id } : { mode, task: qa.id };
    const action = { kind: "review", choice: "Approve", id, strategy } as const;
    expect(() => apply(data, action, member, members)).toThrow();
    expect(data.tasks).toEqual(before);
    apply(data, action, owner, members);
    expect(data.risks[0]?.recovery?.option.mode).toBe(mode);
    expect(qa.due).toBe(
      mode === "parallel" ? "2027-03-09" : mode === "delegate" ? "2027-03-11" : "",
    );
    if (mode === "delegate") expect(qa.owner).toBe(member.id);
    if (mode === "parallel") expect(qa.after).toEqual([]);
    expect(() => apply(data, action, owner, members)).toThrow();
  },
);
