import { createHash } from "node:crypto";

const ttl = 70;
export function redisConfigured() {
  return !!(
    process.env.STRATA_TEST_ISOLATED !== "1" &&
    process.env.VERCEL_ENV !== "preview" &&
    /^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(process.env.UPSTASH_REDIS_REST_URL || "") &&
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

function key(workspace: string, user: string) {
  const scope = [process.env.MONGODB_DB_NAME, workspace, user];
  return "strata:presence:v1:" + createHash("sha256").update(JSON.stringify(scope)).digest("hex");
}

// Only ephemeral presence belongs in Redis. Membership is always resolved in MongoDB.
async function command(args: string[]): Promise<unknown> {
  if (!redisConfigured()) return null;
  try {
    const res = await fetch(process.env.UPSTASH_REDIS_REST_URL!, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN!.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(args[0] === "SET" ? 3500 : 1200),
    });
    if (!res.ok) return null;
    return (await res.json()).result;
  } catch {
    return null;
  }
}

export async function heartbeat(workspace: string, user: string) {
  return (await command(["SET", key(workspace, user), "1", "EX", String(ttl)])) === "OK";
}

export async function online(workspace: string, users: string[]) {
  if (!users.length || !redisConfigured()) return null;
  const result = await command(["MGET", ...users.map((user) => key(workspace, user))]);
  if (!Array.isArray(result) || result.length !== users.length) return null;
  return new Set(users.filter((_, i) => result[i] === "1"));
}
