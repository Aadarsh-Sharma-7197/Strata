// Read-only checks. Never transmit workspace records or print secrets or remote error bodies.
import { existsSync } from "node:fs";
import { MongoClient } from "mongodb";
if (!process.env.CI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const env = process.env;
async function check(label, fn) {
  try {
    console.log(label, await fn());
  } catch (e) {
    console.log(label, "unavailable", e.name);
  }
}
await Promise.all([
  check("Atlas ping", async () => {
    if (!/^mongodb\+srv:\/\/[^/]+\.mongodb\.net(?:[/?]|$)/.test(env.MONGODB_URI || ""))
      return "skipped";
    const client = new MongoClient(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 6000,
      maxPoolSize: 1,
    });
    try {
      await client.connect();
      await client.db(env.MONGODB_DB_NAME).command({ ping: 1 });
      return "OK";
    } finally {
      await client.close();
    }
  }),
  ...["GEMINI_MODEL", "GEMINI_EMBEDDING_MODEL"].map((field) =>
    check(field, async () => {
      if (!env.GEMINI_API_KEY || !env[field]) return "skipped";
      const r = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(env[field]),
        {
          redirect: "error",
          headers: { "x-goog-api-key": env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(8000),
        },
      );
      return "metadata HTTP " + r.status;
    }),
  ),
  check("Ably", async () => {
    if (!env.ABLY_API_KEY) return "skipped";
    const r = await fetch("https://rest.ably.io/stats?clientType=server&limit=1", {
      redirect: "error",
      headers: { Authorization: "Basic " + Buffer.from(env.ABLY_API_KEY).toString("base64") },
      signal: AbortSignal.timeout(8000),
    });
    await r.body?.cancel();
    return "stats HTTP " + r.status;
  }),
]);
