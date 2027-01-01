import { expect, it, describe } from "vitest";
import { apply, empty, delayDate, type Member } from "../../apps/web/src/lib/team";
import { intent, investigate, evidence } from "../../apps/web/src/lib/investigate";
import {
  simulate,
  confirmed,
  decision,
  options,
  parseFinish,
  type Scenario,
} from "../../apps/web/src/lib/intelligence-schedule";
const owner: Member = { id: "o", name: "Lead", role: "owner" },
  peer: Member = { id: "p", name: "Contributor", role: "member" },
  members = [owner, peer];
function fixture() {
  const d = empty();
  const project = apply(
    d,
    { kind: "project", title: "Guest checkout", due: "2027-03-12" },
    owner,
    members,
  );
  const root = apply(
    d,
    { kind: "task", project, title: "Auth API", owner: owner.id, due: "2027-03-05", duration: 2 },
    owner,
    members,
  );
  const next = apply(
    d,
    {
      kind: "task",
      project,
      title: "Run tests",
      owner: owner.id,
      after: [root],
      due: "2027-03-09",
      duration: 2,
    },
    owner,
    members,
  );
  const leaf = apply(
    d,
    {
      kind: "task",
      project,
      title: "Optional guide",
      owner: owner.id,
      priority: "Low",
      after: [next],
      due: "2027-03-10",
      duration: 1,
    },
    owner,
    members,
  );
  const risk = apply(
    d,
    { kind: "message", task: root, project, body: "Retries fail. Delayed by two working days." },
    peer,
    members,
  );
  const s: Scenario = { task: root, project, risk, date: "2027-03-09", mode: "forecast" };
  const ask = (text: string) => investigate(d, members, owner.id, "2027-03-05", { project, text });
  return { d, project, root, next, leaf, risk, s, ask };
}
describe("project intelligence", () => {
  it.each([
    ["Why is this project delayed?", "investigate"],
    ["What are our options?", "recover"],
    ["How can we still meet the deadline?", "recover"],
    ["Show me the timeline", "simulate"],
    ["What if a task finishes tomorrow?", "simulate"],
    ["What changed and why?", "history"],
    ["Prepare the second plan", "draft"],
    ["Who is waiting for me?", "mine"],
    ["Summarize the last meeting", "meeting"],
    ["Who has the most pending work?", "load"],
  ])("routes %s", (q, expected) => expect(intent(q!)).toBe(expected));
  it("uses evidenced changes and preserves baseline across alternatives", () => {
    const { d, root, next, leaf, s, ask } = fixture(),
      before = structuredClone(d);
    const report = ask("Why is this delayed?");
    expect(report.refs[0]?.detail).toContain("Retries fail");
    expect(report.plans.map((p) => p.input.mode)).toEqual(["forecast", "defer", "delegate"]);
    const [a, b, c] = report.plans;
    expect(a?.impacts.map((i) => [i.id, i.to])).toEqual([
      [root, "2027-03-09"],
      [next, "2027-03-11"],
      [leaf, "2027-03-12"],
    ]);
    expect(b?.finish).toBe("2027-03-11");
    expect(c?.finish).toBe(a?.finish);
    expect(ask("Prepare the second plan").selected).toBe("defer");
    expect(ask("Prepare the second plan").text).toContain("without a date");
    expect(ask("Prepare the third plan").text).toContain("changes ownership");
    expect(options(d, members, s, true)).toHaveLength(2);
    expect(d).toEqual(before);
  });
  it("does not guess which pending task, require completed work or invent estimates", () => {
    const { d, root, project, next, ask } = fixture();
    delete d.tasks[0]!.duration;
    expect(ask("Why delayed?").text).toContain("Missing estimates");
    apply(d, { kind: "message", project, task: next, body: "Delayed by one day" }, peer, members);
    expect(ask("Why delayed?").heading).toBe("Choose a task");
    expect(ask("Why delayed?").plans).toHaveLength(0);
    expect(ask("What should I work on today?").refs.some((r) => r.id === root)).toBe(true);
  });
  it("rejects cycles, weekends, cross-project identifiers and fake scope reductions", () => {
    const { d, root, next, s, leaf } = fixture();
    expect(() => simulate(d, members, { ...s, project: "unknown" })).toThrow();
    expect(() => simulate(d, members, { ...s, date: "2027-03-07" })).toThrow();
    expect(() => simulate(d, members, { ...s, mode: "defer", target: next })).toThrow();
    d.tasks.find((t) => t.id === root)!.after = [leaf];
    expect(() => simulate(d, members, s)).toThrow();
  });
  it("binds revisions, decisions and exact preview and verifies persisted values", () => {
    const { d, s, ask } = fixture(),
      p = simulate(d, members, { ...s, date: "2027-03-10" });
    expect(() => decision(d, members, peer, p, "Approve")).toThrow();
    expect(() => decision(d, members, owner, { ...p, finish: "2028-01-01" }, "Approve")).toThrow();
    apply(d, decision(d, members, owner, p, "Approve"), owner, members);
    expect(confirmed(d, p, owner.id, "Approve")).toBe(true);
    expect(ask("What changed and why?").text).toContain("Approved");
    expect(() => decision(d, members, owner, p, "Approve")).toThrow();
    d.tasks[0]!.due = "";
    expect(confirmed(d, p, owner.id, "Approve")).toBe(false);
  });
  it("rejects without moving work and invalidates old previews", () => {
    const { d, s } = fixture(),
      p = simulate(d, members, s),
      dates = d.tasks.map((t) => t.due);
    apply(d, decision(d, members, owner, p, "Reject"), owner, members);
    expect(confirmed(d, p, owner.id, "Reject")).toBe(true);
    expect(d.tasks.map((t) => t.due)).toEqual(dates);
    expect(() => simulate(d, members, s)).toThrow();
  });
  it("keeps semantic ids scoped and returns the matching passage", () => {
    const { d, project } = fixture();
    const note = apply(
      d,
      {
        kind: "note",
        type: "Documents",
        project,
        title: "Guide",
        body: "word ".repeat(1100) + "zanzibar",
      },
      owner,
      members,
    );
    const other = apply(d, { kind: "project", title: "Other" }, owner, members);
    const secret = apply(
      d,
      { kind: "note", type: "Documents", project: other, title: "Secret", body: "zanzibar" },
      owner,
      members,
    );
    const hits = evidence(d, project, "zanzibar", [secret]);
    expect(hits.map((x) => x.id)).toEqual([note]);
    expect(hits[0]?.detail).toContain("zanzibar");
  });
  it("uses calendar weekdays instead of the demo clock", () => {
    expect(parseFinish("Friday", "2027-03-08", "")).toBe("2027-03-12");
    expect(parseFinish("two days", "2027-03-08", "2027-03-05")).toBe("2027-03-09");
  });
});

it("recognizes unambiguous weekday updates without committing tentative statements", () => {
  const text =
    "The authentication API is taking longer than expected. I should have it ready by Friday instead of Tuesday.";
  expect(delayDate(text, "2027-03-09", "2027-03-08")).toBe("2027-03-12");
  expect(delayDate(text, "2027-03-10", "2027-03-08")).toBe("");
  expect(delayDate("If " + text, "2027-03-09", "2027-03-08")).toBe("");
  expect(delayDate("Resolved: delayed by two days", "2027-03-09")).toBe("");
});
it("refuses a missing task reference and keeps a private record outside summaries", () => {
  const { ask, d, project } = fixture();
  expect(ask("Move STR-900 to Friday").plans).toHaveLength(0);
  d.notes.push({
    project,
    title: "Confidential",
    body: "private-only phrase",
    ref: "gmail:private",
    id: "private",
    type: "Documents",
    versions: [],
    due: "",
  });
  expect(evidence(d, project, "private-only", ["private"]).some((x) => x.id === "private")).toBe(
    false,
  );
});
it("prepares a single explicit owner only when dates are settled", () => {
  const { d, s, ask } = fixture();
  expect(ask("Assign Run tests to Contributor").assignment).toBeUndefined();
  apply(d, decision(d, members, owner, simulate(d, members, s), "Reject"), owner, members);
  expect(ask("Assign Run tests to Contributor").assignment?.owner).toBe(peer.id);
  expect(ask("Assign Run tests to unknown").assignment).toBeUndefined();
});
