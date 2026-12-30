import { existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { generateGeminiEmbedding } from "@strata/ai";
import { nearest, collection, entry, prepare } from "../apps/web/src/lib/record-index";
if (!process.env.CI && existsSync(".env.local")) process.loadEnvFile(".env.local");
async function run() {
  const { MONGODB_URI: uri, MONGODB_DB_NAME: name, GEMINI_EMBEDDING_MODEL: model } = process.env;
  if (!uri?.startsWith("mongodb+srv://") || !name || !model) throw Error("missing configuration");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 2 });
  const db = client.db(name),
    store = collection(db),
    workspace = "synthetic-" + randomUUID(),
    id = randomUUID();
  const state = async () =>
    (await store.listSearchIndexes().toArray()).find((i) => i.name === "strata_vector");
  try {
    await client.connect();
    if (process.argv.includes("--create")) await prepare(db);
    let index = await state();
    if (!index && process.argv.includes("--create")) {
      await store.createSearchIndex({
        name: "strata_vector",
        type: "vectorSearch",
        definition: JSON.parse(readFileSync("scripts/atlas-vector.json", "utf8")),
      });
      console.log("Requested strata_vector");
    } else if (!index) throw Error("index absent");
    for (let i = 0; i < 45; i++) {
      index = await state();
      if (index?.queryable || index?.status === "FAILED") break;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    console.log("Vector index", index?.status);
    if (!index?.queryable) throw Error("not queryable");
    if (!process.argv.includes("--probe")) return;
    const title = "Block release until the payment service is restored";
    const v = await generateGeminiEmbedding(title);
    if (!v) throw Error("embedding unavailable");
    await store.insertOne({
      ...entry(workspace, 1, { id, title, body: "Synthetic check" }),
      model,
      embedding: v.vector,
    });
    try {
      for (let i = 0; i < 20; i++) {
        if ((await nearest(db, workspace, v.vector, model)).some((r) => r.id === id)) break;
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      const start = performance.now();
      const query = await generateGeminiEmbedding(
        "Which launch is waiting for checkout to recover?",
      );
      if (!query) throw Error("query unavailable");
      const generated = performance.now();
      const result = await nearest(db, workspace, query.vector, model);
      const elapsed = performance.now();
      if (
        !result.some((r) => r.id === id) ||
        (await nearest(db, workspace + "-other", query.vector, model)).length
      )
        throw Error("retrieval or isolation");
      console.log("Synthetic vector retrieval and isolation PASS", {
        embeddingMs: Math.round(generated - start),
        searchMs: Math.round(elapsed - generated),
        totalMs: Math.round(elapsed - start),
      });
    } finally {
      await store.deleteOne({ workspace, id });
    }
  } finally {
    await client.close();
  }
}
run().catch((e) => {
  console.error(
    "Vector check failed",
    e.name,
    e.codeName || e.code || "check provider configuration",
  );
  process.exitCode = 1;
});
