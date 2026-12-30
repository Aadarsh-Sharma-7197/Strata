const assert = require("node:assert/strict"),
  { SMTPServer } = require("smtp-server"),
  { randomUUID } = require("node:crypto"),
  { MongoClient } = require("mongodb"),
  { spawn } = require("node:child_process"),
  path = require("node:path");
async function run() {
  if (process.argv.includes("--audit")) process.env.VERIFY_LEDGER = "1";
  const { MONGODB_URI, STRATA_TEST_ISOLATED } = process.env;
  assert.equal(STRATA_TEST_ISOLATED, "1");
  assert.match(MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:\d+\/\w+$/);
  const dbname = "httptest_" + randomUUID().replaceAll("-", "");
  const mail = [];
  const smtp = new SMTPServer({
    disabledCommands: ["AUTH", "STARTTLS"],
    authOptional: true,
    onData(stream, session, done) {
      let raw = "";
      stream.on("data", (d) => (raw += d.toString()));
      stream.on("end", () => {
        mail.push(raw.replace(/=\r?\n/g, "").replaceAll("=3D", "="));
        done();
      });
    },
  });
  await new Promise((r) => smtp.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:3216";
  const proc = spawn(
    process.execPath,
    [
      "--require",
      require.resolve("./audit-provider.cjs"),
      require.resolve("next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3216",
    ],
    {
      windowsHide: true,
      cwd: path.resolve(process.argv.slice(2).find((arg) => !arg.startsWith("--")) || "apps/web"),
      stdio: "inherit",
      env: {
        ...process.env,
        MONGODB_DB_NAME: dbname,
        STRATA_TEST_SMTP_PORT: String(smtp.server.address().port),
        NEXT_PUBLIC_APP_URL: origin,
        STRATA_REQUIRE_VERIFICATION: "true",
        STRATA_EMAIL_MODE: "",
        AUTH_SECRET: randomUUID(),
        STRATA_PUSH: "false",
        GEMINI_API_KEY: "test-only",
        GEMINI_MODEL: "test-only",
        GEMINI_EMBEDDING_MODEL: "test-only",
        STRATA_AI_MODE: "gemini_free",
        STRATA_VECTOR: "true",
        STRATA_AI_DAILY_USER_CAP: "8",
        INNGEST_EVENT_KEY: "",
        INNGEST_SIGNING_KEY: "",
      },
    },
  );
  const mongo = await MongoClient.connect(MONGODB_URI);
  try {
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 300));
      assert.equal(proc.exitCode, null);
      if (
        await fetch(origin + "/api/ready")
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
    }
    const post = (url, data, cookie = "") =>
      fetch(origin + "/api/" + url, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify(data),
      });
    const token = () => mail.at(-1).match(/token=([A-Za-z0-9_-]+)/)[1];
    const password = randomUUID();
    async function register(email) {
      const r = await post("auth/register", { name: "Atlas Tester", password, email });
      assert.equal(r.status, 201);
      const cookie = r.headers.get("set-cookie").split(";")[0];
      assert.equal((await r.json()).nextUrl, "/confirm");
      assert.equal((await post("onboarding/workspace", { name: "Atlas" }, cookie)).status, 401);
      assert.equal((await post("auth/resend", {}, cookie)).status, 200);
      const verification = token();
      assert.equal((await post("auth/verify-email", { token: verification })).status, 200);
      assert.match(mail.at(-1), /Welcome to Strata/);
      assert.ok(!(await post("auth/verify-email", { token: verification })).ok);
      return cookie;
    }
    const email = "alpha@example.invalid",
      a = await register(email),
      b = await register("beta@example.invalid");
    const w = await post("onboarding/workspace", { name: "Atlas Launch" }, a);
    assert.equal(w.status, 201);
    const workspaceId = (await w.json()).workspace.id,
      base = "workspaces/" + workspaceId + "/";
    if (process.argv.includes("--semantic")) {
      await require("./semantic-http.cjs")({
        db: mongo.db(dbname),
        workspaceId,
        base,
        post,
        origin,
        a,
        b,
      });
      return;
    }
    const invite = await post(
      "onboarding/invite",
      { workspaceId, email: "beta@example.invalid", sendEmail: true },
      a,
    );
    assert.equal((await invite.json()).emailed, true);
    assert.match(mail.at(-1), /\/invite\//);
    for (const [endpoint, body] of [
      ["board", { kind: "heartbeat" }],
      ["board", { kind: "draft", consent: true, brief: "Test project" }],
      ["reports", { mode: "activity" }],
      ["reports", { mode: "list" }],
      ["search", { op: "lookup", q: "Launch" }],
      ["search", { op: "rebuild" }],
      ["search", { op: "index", consent: true }],
    ]) {
      const denied = await post(base + endpoint, body, b);
      assert.ok([401, 403, 404].includes(denied.status), endpoint + " " + denied.status);
    }
    assert.equal(
      (
        await post(
          base + "board",
          { kind: "question", question: "What changed?", consent: false },
          a,
        )
      ).status,
      400,
    );
    const history = await (await post(base + "reports", { mode: "activity" }, a)).json();
    assert.equal(history.runs.filter((r) => r.operation === "Assistant answer").length, 1);
    assert.equal(history.runs[0].state, "Declined");
    assert.ok(!JSON.stringify(history).includes("What changed?"));
    await require("./tenant-matrix.cjs")({
      db: mongo.db(dbname),
      a,
      b,
      post,
      origin,
      workspaceId,
      base,
    });
    const deletion = (email, cookie, requestOrigin = origin) =>
      fetch(origin + "/api/auth/delete-account", {
        method: "POST",
        headers: { cookie, origin: requestOrigin, "Content-Type": "application/json" },
        body: JSON.stringify({ email, confirm: "DELETE MY ACCOUNT" }),
      });
    const disposable = await register("remove@example.invalid");
    assert.equal((await deletion("remove@example.invalid", disposable, "https://other.invalid")).status, 403);
    assert.equal((await deletion("wrong@example.invalid", disposable)).status, 422);
    assert.equal((await deletion("remove@example.invalid", disposable)).status, 200);
    assert.equal((await deletion("remove@example.invalid", disposable)).status, 401);
    assert.equal((await post(base + "reports", { mode: "usage" }, a)).status, 200);
    assert.equal((await post(base + "reports", { mode: "usage" }, disposable)).status, 401);
    console.log("PASS account deletion, revoked session and usage permissions");
    const count = mail.length;
    await post("auth/forgot-password", { email: "unknown@example.invalid" });
    assert.equal(mail.length, count);
    await post("auth/forgot-password", { email });
    const reset = token(),
      updated = randomUUID();
    assert.ok((await post("auth/reset-password", { token: reset, password: updated })).ok);
    assert.ok(!(await post("auth/reset-password", { token: reset, password })).ok);
    assert.ok(!(await post("auth/login", { email, password })).ok);
    assert.ok((await post("auth/login", { email, password: updated })).ok);
    assert.equal((await post(base + "reports", { mode: "list" }, a)).status, 401);
    console.log(
      "PASS production HTTP signup, verification gate, resend, single use, welcome, invitations, tenant denial, consent audit, reset, session invalidation and login",
    );
  } finally {
    proc.kill();
    smtp.close();
    await mongo.db(dbname).dropDatabase();
    await mongo.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
