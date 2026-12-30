import { getMongoDb } from "@strata/db";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { tracked, recentRuns, coverage } from "../apps/web/src/lib/run-ledger";
import { entry, collection, syncRecords, lookup } from "../apps/web/src/lib/record-index";
import { apply, empty, schedule, type Task } from "../apps/web/src/lib/team";
async function verify() {
  assert.equal(process.env.STRATA_TEST_ISOLATED, "1");
  assert.match(process.env.MONGODB_URI || "", /^mongodb:\/\/127\.0\.0\.1:\d+\/\w+$/);
  const name = "integrity_" + randomUUID().replaceAll("-", "");
  process.env.MONGODB_DB_NAME = name;
  const db = await getMongoDb();
  assert.equal(db.databaseName, name);
  try {
    const data = empty(),
      actor = { id: "u", name: "Dee", role: "owner" };
    const id = apply(data, { kind: "project", title: "Launch", body: "Release" }, actor, [actor]);
    const rows = collection(db);
    await syncRecords(db, "a", data);
    await syncRecords(db, "b", data);
    await rows.updateOne({ workspace: "a", id }, { $set: { embedding: [1, 2, 3], model: "test" } });
    await syncRecords(db, "a", data);
    assert.deepEqual((await rows.findOne({ workspace: "a", id }))?.embedding, [1, 2, 3]);
    data.projects[0]!.title = "Billing";
    data.version++;
    await syncRecords(db, "a", data);
    assert.equal((await rows.findOne({ workspace: "a", id }))?.embedding, undefined);
    assert.equal((await lookup(db, "a", "payments")).length, 1);
    assert.equal((await lookup(db, "b", "payments")).length, 0);
    const later = entry("a", data.version + 1, { id: "later", title: "Future", body: "Later" });
    await rows.insertOne(later);
    data.projects.length = 0;
    await syncRecords(db, "a", data);
    assert.equal(await rows.countDocuments({ workspace: "a", id }), 0);
    assert.equal(await rows.countDocuments({ workspace: "b", id }), 1);
    assert.equal(await rows.countDocuments({ workspace: "a", id: "later" }), 1);
    await tracked("a", "u", "Consent check", async () => Response.json({}, { status: 403 }), {
      consent: false,
    });
    await tracked("a", "u", "Success", async () => 42);
    await assert.rejects(
      tracked("a", "u", "Failure", async () => {
        throw Error("token-data-placeholder");
      }),
    );
    const ledger = await recentRuns("a");
    assert.deepEqual(ledger.map((r) => r.state).sort(), ["Completed", "Declined", "Failed"]);
    assert.ok(!JSON.stringify(ledger).includes("token-data-placeholder"));
    assert.equal((await recentRuns("b")).length, 0);
    assert.equal((await coverage("a")).percent, 100);
    assert.equal((await coverage("b")).percent, null);
    await db.collection("operation_runs").deleteOne({ workspace: "a", state: "Failed" });
    const degraded = await coverage("a");
    assert.equal(degraded.missing, 1);
    assert.equal(degraded.percent, 66.66);
    const admissions = db.collection("operation_admissions");
    const stored = db.collection("operation_runs");
    await tracked("c", "u", "Outer", () => tracked("c", "system", "Nested", async () => true));
    const outer = await stored.findOne({ workspace: "c", operation: "Outer" });
    assert.ok(outer);
    assert.equal(await stored.countDocuments({ workspace: "c", parent: outer._id }), 1);
    await tracked("d", "u", "Unfinished", async () => true);
    await stored.updateOne(
      { workspace: "d" },
      { $set: { state: "Started" }, $unset: { finished: 1, status: 1 } },
    );
    assert.equal((await coverage("d")).pending, 1);
    await admissions.updateOne({ workspace: "d" }, { $set: { started: new Date(0) } });
    assert.equal((await coverage("d")).stalled, 1);
    // Simulate unavailable storage without disconnecting the shared server.
    await stored.createIndex(
      { workspace: 1 },
      { unique: true, partialFilterExpression: { workspace: "fault" } },
    );
    await tracked("fault", "u", "Allowed", async () => true);
    let executed = false;
    await assert.rejects(
      tracked("fault", "u", "Must not execute", async () => {
        executed = true;
      }),
    );
    assert.equal(executed, false);
    assert.equal((await coverage("fault")).missing, 1);
    const graph: Task[] = Array.from({ length: 4096 }, (_, i) => ({
      id: String(i),
      title: "Task " + i,
      key: "STR-" + i,
      body: "",
      due: "2027-02-01",
      project: "a",
      after: i ? [String(Math.floor((i - 1) / 2))] : [],
      status: "To do",
      parent: "",
      owner: "u",
      priority: "Normal",
    }));
    const changes = schedule(graph, "0", "2027-02-03");
    assert.equal(changes.length, graph.length);
    assert.ok(graph.every((t) => t.due === "2027-02-01"));
    graph[0]!.after = ["4095"];
    assert.throws(() => schedule(graph, "0", "2027-02-03"));
    console.log(
      "PASS incremental updates, vector preservation, stale deletion, tenant isolation, 3/3 recorded attempts, missing and stalled detection, fail-closed admission, parent correlation, branching graph of 4096 tasks and cycle rejection.",
    );
  } finally {
    await db.dropDatabase();
  }
}
verify().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
