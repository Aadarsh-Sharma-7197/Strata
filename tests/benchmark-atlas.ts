import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import { MongoClient } from "mongodb";
import { generateGeminiEmbedding } from "@strata/ai";
import { nearest, entry, collection } from "../apps/web/src/lib/record-index";
if (!process.env.CI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const { MONGODB_URI: uri, MONGODB_DB_NAME: name, GEMINI_EMBEDDING_MODEL: model } = process.env;
  if (
    !uri?.startsWith("mongodb+srv://") ||
    !name ||
    !model ||
    process.env.STRATA_AI_MODE !== "gemini_free" ||
    process.env.STRATA_VECTOR !== "true"
  )
    throw Error("config");
  const cases = JSON.parse(readFileSync("tests/semantic-cases.json", "utf8")) as [
    string,
    string,
    string,
  ][];
  const cap = Number(process.env.STRATA_AI_EMBEDDING_DAILY_CAP || 40);
  if (!Number.isSafeInteger(cap) || cap < cases.length * 3) throw Error("cap");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 2 });
  const db = client.db(name),
    rows = collection(db),
    workspace = "synthetic-" + randomUUID(),
    other = workspace + "-control";
  let inserted = false;
  try {
    const index = (await rows.listSearchIndexes().toArray()).find(
      (i) => i.name === "strata_vector",
    );
    if (!index?.queryable) throw Error("index");
    const day = 86400000,
      bucket = Math.floor(Date.now() / day),
      _id = createHash("sha256")
        .update("vector-app-" + bucket)
        .digest("hex");
    const counter = db.collection<{ _id: string; count: number; expiresAt: Date }>("usage_windows");
    await counter.updateOne(
      { _id },
      { $setOnInsert: { count: 0, expiresAt: new Date((bucket + 1) * day) } },
      { upsert: true },
    );
    if (
      !(await counter.findOneAndUpdate(
        { _id, count: { $lte: cap - cases.length * 3 } },
        { $inc: { count: cases.length * 3 } },
      ))
    )
      throw Error("budget");
    async function embed(text: string) {
      const v = await generateGeminiEmbedding(text);
      if (!v) throw Error("embedding");
      return v.vector;
    }
    const docs = [];
    for (const [i, [title]] of cases.entries()) {
      docs.push({
        ...entry(workspace, 1, { id: String(i), title, body: "" }),
        embedding: await embed(title),
        model,
      });
      await sleep(1600);
    }
    inserted = true;
    await rows.insertMany([
      ...docs,
      { ...docs[0]!, id: "tenant-control", workspace: other },
      { ...docs[0]!, id: "model-control", model: "other-" + model },
    ]);
    for (let j = 0; j < 30; j++) {
      const warm = await nearest(db, workspace, docs[0]!.embedding, model);
      const control = await nearest(db, other, docs[0]!.embedding, model);
      if (
        warm.length === cases.length &&
        control.length === 1 &&
        control[0]?.id === "tenant-control"
      )
        break;
      if (j === 29) throw Error("index lag");
      await sleep(1500);
    }
    const results = [];
    for (const pass of [1, 2] as const)
      for (const [i, c] of cases.entries()) {
        const start = performance.now(),
          q = await embed(c[pass]),
          mid = performance.now(),
          hits = await nearest(db, workspace, q, model),
          end = performance.now();
        if (hits.some((h) => !docs.some((d) => d.id === h.id))) throw Error("scope");
        const pos = hits.findIndex((h) => h.id === String(i));
        results.push({
          topic: i,
          pass,
          rank: pos < 0 ? null : pos + 1,
          embed: mid - start,
          search: end - mid,
          total: end - start,
        });
        await sleep(1600);
      }
    const stats = (key: "embed" | "search" | "total") => {
      const times = results.map((r) => r[key]).sort((a, b) => a - b);
      return Object.fromEntries(
        [50, 95, 99, 100].map((n) => [
          "p" + n,
          Math.round(times[Math.ceil((n * times.length) / 100) - 1]!),
        ]),
      );
    };
    const summary = {
      model,
      records: docs.length,
      queries: results.length,
      top1: results.filter((r) => r.rank === 1).length,
      top3: results.filter((r) => r.rank && r.rank <= 3).length,
      under1s: results.filter((r) => r.total < 1000).length,
      embeddingMs: stats("embed"),
      atlasMs: stats("search"),
      totalMs: stats("total"),
    };
    mkdirSync("test-results", { recursive: true });
    writeFileSync(
      "test-results/atlas-semantic.json",
      JSON.stringify({ summary, results }, null, 2),
    );
    console.log(JSON.stringify(summary));
  } finally {
    try {
      if (inserted) await rows.deleteMany({ workspace: { $in: [workspace, other] } });
    } finally {
      await client.close();
    }
  }
}
main().catch((e) => {
  console.error(
    "Atlas benchmark failed",
    ["config", "cap", "budget", "index", "embedding", "index lag", "scope"].includes(e.message)
      ? e.message
      : e.name,
  );
  process.exitCode = 1;
});
