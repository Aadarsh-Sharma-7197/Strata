import "server-only";
import { getMongoDb } from "@strata/db";
import { createHash } from "node:crypto";
// Fixed windows shared by all serverless instances. The TTL only handles cleanup.
export async function allow(key: string, max: number, period = 900000) {
  const db = await getMongoDb();
  const counter = db.collection<{ _id: string; count: number; expiresAt: Date }>("usage_windows");
  const bucket = Math.floor(Date.now() / period);
  const id = createHash("sha256")
    .update(key + "-" + bucket)
    .digest("hex");
  await counter.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  const row = await counter.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * period) } },
    { upsert: true, returnDocument: "after" },
  );
  return !!row && row.count <= max;
}
export async function aiBudget(user: string) {
  const day = 86400000;
  return (
    (await allow("gemini-" + user, Number(process.env.STRATA_AI_DAILY_USER_CAP || 5), day)) &&
    (await allow("gemini-total", Number(process.env.STRATA_AI_DAILY_GLOBAL_CAP || 20), day))
  );
}
export function limited() {
  return Response.json(
    {
      message: "Please try again later.",
      error: { message: "Request limit reached. Please try again later." },
    },
    { status: 429 },
  );
}

export async function usageStatus(user: string) {
  const db = await getMongoDb(),
    day = 86400000,
    bucket = Math.floor(Date.now() / day);
  async function read(key: string) {
    const id = createHash("sha256")
      .update(key + "-" + bucket)
      .digest("hex");
    return (
      (await db.collection<{ _id: string; count: number }>("usage_windows").findOne({ _id: id }))
        ?.count ?? 0
    );
  }
  const limit = Number(process.env.STRATA_AI_DAILY_USER_CAP || 5);
  return {
    used: Math.min(limit, await read("gemini-" + user)),
    limit,
    atLimit: (await read("gemini-total")) >= Number(process.env.STRATA_AI_DAILY_GLOBAL_CAP || 20),
  };
}
