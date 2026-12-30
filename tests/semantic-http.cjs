// Called by the isolated test runner after registering two real HTTP sessions.
const assert = require("node:assert/strict");
const { gzipSync } = require("node:zlib");
const { randomUUID } = require("node:crypto");
const { writeFileSync, mkdirSync } = require("node:fs");
const cases = require("./semantic-cases.json");
module.exports = async ({ db, workspaceId, base, post, origin, a, b }) => {
  assert.ok(db.databaseName.startsWith("httptest_"));
  const route = base + "search";
  const board = await fetch(origin + "/api/" + base + "board", { headers: { cookie: a } });
  const data = (await board.json()).data;
  data.projects = [{ id: "launch", title: "Product", body: "", due: "" }];
  data.notes = Array.from({ length: 100000 }, (_, n) => ({
    id: "n" + n,
    project: "launch",
    type: n % 5 === 0 ? "Meetings" : "Documents",
    title: ["Atlas", "Birch", "Finch", "Copper", "Orion"][n % 5] + " " + n,
    body: cases[n % cases.length][0] + " Sprint " + (n % 97) + " Team " + (n % 37),
    due: "",
    versions: [],
  }));
  const prior = data.version++;
  const raw = Buffer.from(JSON.stringify(data)),
    revision = randomUUID(),
    size = 512 * 1024;
  const count = Math.ceil(raw.length / size);
  for (let part = 0; part < count; part++)
    await db.collection("board_pages").insertOne({
      workspace: workspaceId,
      revision,
      part,
      created: new Date(),
      payload: gzipSync(raw.subarray(part * size, (part + 1) * size)).toString("base64"),
    });
  assert.equal(
    (
      await db
        .collection("team_boards")
        .updateOne(
          { _id: workspaceId, "data.version": prior },
          { $set: { data: { version: data.version, revision, count } } },
        )
    ).modifiedCount,
    1,
  );
  const start = performance.now();
  assert.equal((await post(route, { op: "rebuild" }, a)).status, 200);
  const buildMs = Math.round(performance.now() - start);
  const records = await db.collection("work_search").countDocuments({ workspace: workspaceId });
  assert.equal(records, 100001);
  await db
    .collection("work_search")
    .insertOne({ workspace: "other", id: "outside", title: cases[0][1], body: "", version: 1 });
  const ask = (q, user = a) => post(route, { op: "semantic", q }, user);
  assert.ok([403, 404].includes((await ask(cases[0][1], b)).status));
  const samples = [];
  const queries = cases.flatMap((row, i) => row.slice(1).map((q) => ({ q, i })));
  async function sample({ q, i }) {
    const begin = performance.now();
    const res = await ask(q),
      payload = await res.json();
    const ms = performance.now() - begin;
    assert.equal(res.status, 200);
    assert.equal(payload.indexed, records);
    assert.equal(payload.results.length, 12);
    assert.ok(!payload.results.some((x) => x.id === "outside"));
    const run = res.headers.get("x-strata-run");
    assert.ok(run);
    const relevant = payload.results.map((r) => Number(r.id.slice(1)) % cases.length === i);
    samples.push({ ms, top: relevant[0], precision: relevant.filter(Boolean).length / 12, run });
  }
  await sample(queries[0]);
  const coldMs = Math.round(samples[0].ms);
  for (let repeat = 0; repeat < 3; repeat++)
    for (let j = 0; j < queries.length; j += 2)
      await Promise.all(queries.slice(j, j + 2).map(sample));
  assert.equal(
    await db
      .collection("operation_runs")
      .countDocuments({
        workspace: workspaceId,
        _id: { $in: samples.map((s) => s.run) },
        state: "Completed",
      }),
    samples.length,
  );
  const sorted = samples.map((s) => s.ms).sort((a, b) => a - b);
  const p = (n) => Math.round(sorted[Math.ceil((n * sorted.length) / 100) - 1] * 100) / 100;
  const summary = {
    records,
    buildMs,
    coldMs,
    uniqueQueries: queries.length,
    requests: samples.length,
    concurrency: 2,
    p50: p(50),
    p95: p(95),
    p99: p(99),
    under1s: sorted.filter((ms) => ms < 1000).length,
    top1: samples.filter((s) => s.top).length,
    precision12: samples.reduce((v, s) => v + s.precision, 0) / samples.length,
    audited: samples.length,
  };
  console.log(JSON.stringify(summary));
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/semantic-http.json", JSON.stringify(summary, null, 2));
  assert.ok(summary.p95 < 1000 && summary.top1 >= samples.length * 0.8);
};
