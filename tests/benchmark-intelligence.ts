import { apply, empty, type Action } from "../apps/web/src/lib/team";
import { investigate } from "../apps/web/src/lib/investigate";
const d = empty(),
  a = { id: "o", name: "Lead", role: "owner" } as const,
  b = { id: "m", name: "Peer", role: "member" } as const,
  ms = [a, b];
const add = (act: Action) => apply(d, act, a, ms);
const project = add({ kind: "project", title: "Schedule benchmark", due: "2027-05-31" });
let task = "",
  first = "";
for (let i = 0; i < 50; i++) {
  task = add({
    kind: "task",
    project,
    title: "Work " + i,
    owner: a.id,
    after: task ? [task] : [],
    duration: 1,
    due: new Date(Date.UTC(2027, 2, 8 + i + Math.floor(i / 5) * 2)).toISOString().slice(0, 10),
    priority: i === 49 ? "Low" : "High",
  });
  if (!i) first = task;
}
add({ kind: "message", task: first, project, body: "Delayed by two working days." });
const samples = [];
for (let n = 0; n < 220; n++) {
  const t = performance.now(),
    result = investigate(d, ms, a.id, "2027-03-08", {
      project,
      text: "Can we recover the deadline?",
    });
  if (result.plans.length !== 3 || result.plans[0]?.impacts.length !== 50)
    throw Error("Expected three plans with a 50-task chain");
  if (n >= 20) samples.push(performance.now() - t);
}
samples.sort((x, y) => x - y);
console.log({ tasks: 50, measured: samples.length, p50Ms: samples[99], p95Ms: samples[189] });
