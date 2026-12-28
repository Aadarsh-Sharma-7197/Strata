import { MongoClient } from "mongodb";
import { prepare, entry, collection, lookup } from "../apps/web/src/lib/record-index";
import { randomUUID } from "node:crypto";
async function run() {
  const uri = process.env.MONGODB_URI;
  if (process.env.STRATA_TEST_ISOLATED !== "1" || !uri?.startsWith("mongodb://127.0.0.1:"))
    throw Error("Only run with a disposable local server");
  const client = await MongoClient.connect(uri);
  const name = "bench_" + randomUUID().replaceAll("-", "");
  const db = client.db(name);
  try {
    await prepare(db);
    const start = performance.now();
    for (let i = 0; i < 100000; i += 1000)
      await collection(db).insertMany(
        Array.from({ length: 1000 }, (_, j) => {
          const n = i + j;
          return entry("team", 1, {
            id: String(n),
            title:
              [
                "Fix authentication bug",
                "Audit billing endpoint",
                "Prepare launch docs",
                "Review mobile design",
              ][n % 4] +
              " " +
              n,
            body: "Sprint " + (n % 37) + " group " + (n % 13),
          });
        }),
      );
    const elapsed = performance.now() - start;
    const samples: number[] = [];
    for (let i = 0; i < 100; i++) {
      const time = performance.now(),
        hits = await lookup(
          db,
          "team",
          ["login error", "payments api", "release documentation", "ios ux"][i % 4]!,
        );
      samples.push(performance.now() - time);
      if (!hits.length || Number(hits[0]!.id) % 4 !== i % 4) throw Error("Relevance failed");
    }
    if ((await lookup(db, "other", "auth")).length) throw Error("Scope failed");
    samples.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        documents: await collection(db).countDocuments(),
        insertMs: elapsed,
        queries: samples.length,
        p50: samples[49],
        p95: samples[94],
        max: samples[99],
      }),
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
