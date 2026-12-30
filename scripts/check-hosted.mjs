// Read-only checks. Never follow an auth redirect or log response bodies.
import assert from "node:assert/strict";
const input = process.argv[2];
if (!input) throw Error("Supply the exact deployment origin");
const url = new URL(input);
const local = ["localhost", "127.0.0.1"].includes(url.hostname);
if (
  url.origin !== input ||
  (!local && (url.protocol !== "https:" || !url.hostname.endsWith(".vercel.app")))
)
  throw Error("Use the HTTPS Vercel origin or a loopback test server");
const preview = process.argv.includes("--preview");
async function request(path, status, post = false) {
  const res = await fetch(new URL(path, url), {
    redirect: "manual",
    method: post ? "POST" : "GET",
    headers: post ? { "Content-Type": "application/json" } : {},
    body: post ? "{}" : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (res.status !== status)
    throw Error(
      path +
        " expected " +
        status +
        ", got " +
        res.status +
        ". Check protection and deployment settings.",
    );
  if (path.startsWith("/api/")) assert.match(res.headers.get("cache-control") || "", /no-store/);
  return res;
}
for (const path of ["/", "/signin", "/signup"]) {
  const r = await request(path, 200);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.match(await r.text(), /Strata/i);
}
const health = await (await request("/api/health", 200)).json();
assert.equal(health.service, "strata");
assert.equal(health.envMode, "private_dev");
await request("/api/dev-session", 403, true);
await request("/api/workspaces", 401);
const me = await (await request("/api/auth/me", 200)).json();
assert.equal(me.authenticated, false);
const ready = await (await request("/api/ready", preview ? 503 : 200)).json();
assert.equal(ready.ready, !preview);
if (preview) {
  assert.equal(health.aiMode, "fixture");
  assert.equal(health.adapters.database, "unconfigured");
  await request("/api/inngest", 503);
} else {
  assert.equal(health.aiMode, "gemini_free");
  for (const [key, value] of Object.entries({
    auth: "email_configured",
    workflows: "inngest_configured",
    realtime: "ably_configured",
    presence: "redis_configured",
    transport: "websocket",
    search: "vector_configured",
  }))
    assert.equal(health.adapters[key], value);
  const options = await (await request("/api/auth/options", 200)).json();
  assert.ok(["google", "github"].every((p) => options.providers.includes(p)));
}
console.log(
  "PASS",
  preview ? "isolated preview" : "hosted readiness",
  "pages, response headers, anonymous access, developer login lockout, configuration and readiness",
);
