// Opt-in only. Uses real Ably and Upstash with a disposable loopback Mongo database.
const { chromium } = require("@playwright/test");
const { MongoClient } = require("mongodb");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const origin = "http://127.0.0.1:3267";
async function verify() {
  const uri = process.env.MONGODB_URI;
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+\/\w+$/);
  const name = "socket_" + randomUUID().replaceAll("-", "");
  const cwd = path.resolve(process.argv[2] || "apps/web");
  const env = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    MONGODB_URI: uri,
    MONGODB_DB_NAME: name,
    AUTH_SECRET: randomUUID(),
    STRATA_ENV_MODE: "local_dev",
    STRATA_REQUIRE_VERIFICATION: "false",
    NEXT_PUBLIC_APP_URL: origin,
    STRATA_AI_MODE: "fixture",
    STRATA_PUSH: "true",
    CI: "1",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  process.loadEnvFile(".env.local");
  for (const key of ["ABLY_API_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
    assert.ok(process.env[key], "Missing " + key);
    env[key] = process.env[key];
  }
  const db = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 3000 });
  const server = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "3267"],
    { cwd, env, windowsHide: true, stdio: "ignore" },
  );
  let browser;
  try {
    for (let i = 0; i < 50; i++) {
      await delay(300);
      assert.equal(server.exitCode, null, "Test server failed");
      if (
        await fetch(origin + "/api/ready")
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
    }
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
    const ctx = await browser.newContext();
    const post = async (url, data) => {
      const res = await ctx.request.post(origin + "/api/" + url, { data });
      assert.ok(res.ok(), url + " " + res.status());
      return res.json();
    };
    await post("auth/register", {
      name: "Socket Tester",
      email: name + "@example.invalid",
      password: randomUUID(),
    });
    const { workspace } = await post("onboarding/workspace", { name: "Socket test" });
    const route = "workspaces/" + workspace.id + "/board";
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    let frames = 0;
    page.on("websocket", (ws) => ws.on("framereceived", () => frames++));
    await page.goto(origin + "/app/w/" + workspace.id);
    await page.getByText("Integrations", { exact: true }).first().click({ timeout: 12000 });
    await page.getByText(/Connected via WebSocket/).waitFor({ timeout: 20000 });
    assert.ok(frames > 0);
    const board = await (await ctx.request.get(origin + "/api/" + route)).json();
    assert.ok(board.members[0].active, "Missing presence");
    assert.equal(
      await db
        .db(name)
        .collection("workspace_members")
        .countDocuments({ lastSeen: { $exists: true } }),
      0,
      "Used MongoDB fallback",
    );
    const before = frames;
    const refresh = page.waitForResponse((r) => r.url().includes(route + "?since=") && r.ok(), {
      timeout: 8000,
    });
    const [updated] = await Promise.all([
      refresh,
      post(route, {
        action: { kind: "project", title: "Synthetic launch" },
        version: board.data.version,
      }),
    ]);
    assert.ok(frames > before);
    assert.ok((await updated.json()).data.projects.some((p) => p.title === "Synthetic launch"));
    assert.deepEqual(errors, []);
    console.log(
      "PASS Chrome WebSocket connection, Redis presence and project refresh before polling",
    );
  } finally {
    await browser?.close();
    server.kill();
    await db.db(name).dropDatabase();
    await db.close();
  }
}
verify().catch((e) => {
  console.error(e.name, e.message.split("\n")[0].replace(/wss:\/\/\S+/g, "[socket]"));
  process.exitCode = 1;
});
