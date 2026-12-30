import { BSON, MongoClient } from "mongodb";
import { commit, root, restore, readPart } from "../apps/web/src/lib/revisions";
import { empty } from "../apps/web/src/lib/team";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
async function run() {
  const uri = process.env.MONGODB_URI;
  if (process.env.STRATA_TEST_ISOLATED !== "1" || !uri?.startsWith("mongodb://127.0.0.1:"))
    throw Error("Disposable localhost only");
  const client = await MongoClient.connect(uri);
  const db = client.db("revisions_" + randomUUID().replaceAll("-", ""));
  try {
    const d = empty();
    await db
      .collection<{ _id: string; data: typeof d }>("team_boards")
      .insertOne({ _id: "w", data: d });
    d.version++;
    d.notes = Array.from({ length: 500 }, (_, i) => ({
      id: String(i),
      project: "p",
      title: "Notes " + i,
      body: "hello 🌱".repeat(2400),
      type: "Documents",
      due: "",
      versions: [],
    }));
    const writes = await Promise.all([commit(db, "w", 0, d), commit(db, "w", 0, d)]);
    assert.equal(writes.filter(Boolean).length, 1);
    const pointer = await root(db, "w");
    assert(pointer && "revision" in pointer);
    const actual = await restore(db, "w", pointer);
    assert.deepEqual(actual, d);
    const pages = await Promise.all(
      Array.from({ length: pointer.count }, (_, i) => readPart(db, "w", pointer.revision, i)),
    );
    assert.equal(Buffer.concat(pages).toString(), JSON.stringify(d));
    // Restore the serialized pointer and immutable pages into a distinct empty database.
    const recovery = client.db("restore_" + randomUUID().replaceAll("-", ""));
    try {
      for (const collection of ["team_boards", "board_pages"]) {
        for await (const doc of db
          .collection(collection)
          .find(
            collection === "team_boards" ? {} : { workspace: "w", revision: pointer.revision },
          )) {
          await recovery.collection(collection).insertOne(BSON.deserialize(BSON.serialize(doc)));
        }
      }
      const recovered = await root(recovery, "w");
      assert(recovered);
      assert.deepEqual(await restore(recovery, "w", recovered), d);
      assert.equal(await root(recovery, "other"), undefined);
    } finally {
      await recovery.dropDatabase();
    }
    await assert.rejects(readPart(db, "other", pointer.revision, 0));
    await db
      .collection("board_pages")
      .deleteOne({ workspace: "w", revision: pointer.revision, part: 1 });
    await assert.rejects(restore(db, "w", pointer));
    console.log(
      "PASS · clean database restore, competing writes, multi-page read, Unicode, workspace isolation, incomplete snapshot",
      pointer.count,
      Buffer.byteLength(JSON.stringify(d)),
    );
  } finally {
    await db.dropDatabase();
    await client.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
