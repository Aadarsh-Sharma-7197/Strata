const assert = require("node:assert/strict");
module.exports = async ({ db, w, base, a, b, peer, project, post, get, origin }) => {
  const runs = db.collection("operation_runs"),
    admissions = db.collection("operation_admissions");
  const submitted = new Set();
  const baseline = await admissions.countDocuments({ workspace: w });
  async function attempt(path, body, code = 200, cookie = a) {
    const res =
      path === "audio"
        ? await fetch(origin + "/api/" + base + "board", {
            method: "POST",
            headers: {
              cookie,
              "Content-Type": "application/octet-stream",
              ...(body.consent ? { "x-strata-audio-consent": "granted" } : {}),
            },
            body: "ID3test",
          })
        : await post(base + path, body, cookie);
    const id = res.headers.get("x-strata-run");
    assert.equal(
      res.status,
      code,
      path + " " + (body.kind || body.op || body.action?.kind || body.mode),
    );
    assert.ok(id && !submitted.has(id), "Missing or duplicate receipt " + path + " " + code);
    submitted.add(id);
    const run = await runs.findOne({ _id: id, workspace: w });
    assert.equal(run?.status, code);
    assert.equal(run.state, code < 400 ? "Completed" : code < 500 ? "Declined" : "Failed");
    assert.ok(run.finished >= run.started);
    assert.ok(
      await admissions.findOne({
        _id: id,
        workspace: w,
        actor: run.actor,
        operation: run.operation,
      }),
    );
    return res.json();
  }
  const board = async () => (await (await get(base + "board", a)).json()).data;
  const write = async (action, code = 200, who = a) =>
    attempt("board", { action, version: (await board()).version }, code, who);
  await attempt("audio", {}, 403);
  await attempt("board", { kind: "draft", brief: "secret-fixture", consent: false }, 400);
  await attempt("board", { kind: "question", question: "secret-fixture", consent: false }, 400);
  await attempt("board", { action: { kind: "invalid" }, version: 1 }, 422);
  await attempt("search", { op: "vector", q: "secret-fixture", consent: false }, 400);
  await attempt("search", { op: "index", consent: false }, 400);
  await attempt("search", { op: "rebuild" });
  const matches = await attempt("search", { op: "semantic", q: "SaffronSecret" });
  assert.equal(matches.results[0].title, "SaffronSecret");
  assert.ok(!JSON.stringify(matches).includes("CobaltSecret"));
  const transcript = await attempt("audio", { consent: true });
  assert.match(transcript.text, /Speaker 1/);
  const draft = await attempt("board", { kind: "draft", brief: "secret-fixture", consent: true });
  assert.equal(draft.plan[0].title, "Test launch");
  await attempt("board", { kind: "draft", brief: "synthetic-outage", consent: true }, 503);
  const response = await attempt("board", {
    kind: "question",
    question: "SaffronSecret",
    consent: true,
  });
  assert.equal(response.links.length, 1);
  await attempt("search", { op: "index", consent: true });
  const nested = await runs.find({ workspace: w, operation: "Embed record" }).toArray();
  assert.equal(nested.length, 1);
  assert.ok(submitted.has(nested[0].parent));
  await attempt("reports", { mode: "save" });
  await attempt("reports", { mode: "enable" });
  await attempt("reports", { mode: "disable" });
  await write({
    kind: "note",
    project,
    title: "Meeting",
    body: "secret-fixture",
    type: "Meetings",
    actions: ["Review QA"],
  });
  const task = (await write({ kind: "task", project, title: "Backend", due: "2027-04-01" }))
    .created;
  // A write must invalidate both the warmed cache and the stored snapshot.
  const updated = await attempt("search", { op: "semantic", q: "Backend" });
  assert.ok(updated.results.some((hit) => hit.id === task));
  assert.ok(updated.indexed > matches.indexed);
  assert.ok(!JSON.stringify(updated).includes("CobaltSecret"));
  const message = { kind: "message", project, task, body: "secret-fixture", until: "2027-04-06" };
  const risk = (await write(message)).created;
  await db
    .collection("workspace_members")
    .updateOne({ workspaceId: w, userId: peer }, { $set: { status: "active", role: "member" } });
  const review = { kind: "review", id: risk, choice: "Approve" };
  await write(review, 422, b);
  assert.equal((await board()).tasks.find((t) => t.id === task).due, "2027-04-01");
  await write({ ...review, choice: "Revise", until: "2027-04-07" });
  await write({ ...review, choice: "Reject" });
  await write(review, 422);
  const next = (await write(message)).created;
  await attempt("board", { version: 0, action: { ...review, id: next } }, 409);
  await write({ ...review, id: next });
  const saved = await board();
  assert.equal(saved.tasks.find((t) => t.id === task).due, "2027-04-06");
  assert.ok(submitted.has(saved.history[0].id));
  await db
    .collection("workspace_members")
    .updateOne({ workspaceId: w, userId: peer }, { $set: { status: "removed" } });
  assert.equal(
    (await admissions.countDocuments({ workspace: w })) - baseline,
    submitted.size + nested.length,
  );
  const report = await (await post(base + "reports", { mode: "coverage" }, a)).json();
  assert.equal(report.percent, 100);
  assert.equal(report.terminal, baseline + submitted.size + nested.length);
  assert.ok(
    !JSON.stringify(await runs.find({ workspace: w }).toArray()).includes("secret-fixture"),
  );
  console.log(
    "PASS independent HTTP receipts",
    submitted.size,
    "matched; workspace reconciliation",
    report,
  );
};
