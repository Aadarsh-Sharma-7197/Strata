import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { heartbeat, online, redisConfigured } from "../apps/web/src/lib/presence";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!redisConfigured()) throw Error("Configure Upstash Redis REST URL and token locally");
const workspace = randomUUID(),
  user = randomUUID();
if (!(await heartbeat(workspace, user))) throw Error("Presence write unavailable");
const [here, elsewhere] = await Promise.all([
  online(workspace, [user, randomUUID()]),
  online(randomUUID(), [user]),
]);
if (!here?.has(user) || here.size !== 1 || elsewhere?.size !== 0)
  throw Error("Presence isolation check failed");
console.log(
  "PASS Redis heartbeat, batch read and cross-workspace separation. Test key expires automatically.",
);
