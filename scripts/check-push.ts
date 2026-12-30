import { createClient, type PubSubClient } from "@ably/pubsub-device";
import { randomUUID } from "node:crypto";
import { subscribeToken } from "../apps/web/src/lib/realtime";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const key = process.env.ABLY_API_KEY?.trim();
if (!key) throw Error("Missing Ably key");
const nonce = randomUUID(),
  w = randomUUID(),
  channel = encodeURIComponent("team:" + w);
const ctrl = new AbortController(),
  timer = setTimeout(() => ctrl.abort(), 22000);
const clients: PubSubClient[] = [];
const received = new Set<string>();
async function listen(user: string) {
  const client = createClient({
    token: await subscribeToken(key!, user, w),
    transports: ["web_socket"],
    logLevel: 0,
  });
  clients.push(client);
  await client.channels.get("team:" + w).subscribe("refresh", (msg) => {
    if (msg.data === nonce) received.add(user);
  });
}
const timeout = new Promise<never>((_, reject) =>
  ctrl.signal.addEventListener("abort", () => reject(Error("timeout")), { once: true }),
);
try {
  await Promise.race([Promise.all([listen("test-a"), listen("test-b")]), timeout]);
  const sent = await fetch(
    "https://rest.ably.io/channels/" + channel + "/messages?clientType=server",
    {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: "Basic " + Buffer.from(key).toString("base64"),
        "Content-Type": "application/json",
      },
      signal: ctrl.signal,
      body: JSON.stringify({ name: "refresh", data: nonce }),
    },
  );
  if (!sent.ok) {
    console.error("Ably status", sent.status, Number(sent.headers.get("x-ably-errorcode")));
    throw Error("publish " + sent.status);
  }
  while (received.size < 2) {
    await Promise.race([new Promise((resolve) => setTimeout(resolve, 100)), timeout]);
  }
  console.log("PASS WebSocket refresh received by both isolated Ably subscribers");
} catch (err) {
  const code = (err as { code?: number }).code;
  console.error(
    "Subscribers",
    clients.map((c) => [c.connection.state, c.connection.errorReason?.code]),
    "error code",
    Number(code),
  );
  console.error("WebSocket verification failed. Check connectivity and team:* capabilities.");
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
  clients.forEach((c) => c.close());
  ctrl.abort();
}
