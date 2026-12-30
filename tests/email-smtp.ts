import { SMTPServer } from "smtp-server";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createAuthToken, getMongoDb, hashToken } from "@strata/db";
import { accountMail, drain, enqueue, teamMail, welcome } from "../apps/web/src/lib/mail-outbox";
import { provider } from "../apps/web/src/lib/delivery";
import { empty, type Risk } from "../apps/web/src/lib/team";
import { renderMail, type MailKind } from "../apps/web/src/lib/email-template";
import { mkdirSync, writeFileSync } from "node:fs";

async function run() {
  const uri = process.env.MONGODB_URI;
  if (
    !uri ||
    !/^mongodb:\/\/127\.0\.0\.1:\d+\/\w+$/.test(uri) ||
    process.env.STRATA_TEST_ISOLATED !== "1" ||
    process.env.VERCEL
  )
    throw Error("Requires isolated loopback MongoDB");
  const database = "mail_" + randomUUID().replaceAll("-", "");
  const messages: { raw: string; to: string }[] = [];
  let fail = 0;
  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ["AUTH", "STARTTLS"],
    onData(stream, session, done) {
      let raw = "";
      stream.on("data", (data) => (raw += data.toString()));
      stream.on("end", () => {
        if (fail) {
          const responseCode = fail;
          fail = 0;
          return done(Object.assign(Error("simulated"), { responseCode }));
        }
        messages.push({ raw, to: session.envelope.rcptTo[0]!.address });
        done();
      });
    },
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server as unknown as { server: { address(): { port: number } } }).server.address()
    .port;
  Object.assign(process.env, {
    MONGODB_DB_NAME: database,
    AUTH_SECRET: randomUUID(),
    STRATA_TEST_SMTP_PORT: String(port),
    STRATA_EMAIL_MODE: "",
    NEXT_PUBLIC_APP_URL: "https://strata.example.invalid",
  });
  assert.equal(provider(), "capture");
  const db = await getMongoDb();
  assert.equal(db.databaseName, database);
  const queue = db.collection("mail_outbox");
  const to = "owner@example.invalid",
    guest = "guest@example.invalid";
  const users = db.collection("users");
  try {
    await users.insertMany([
      { id: "o", email: to, emailVerified: false },
      { id: "g", email: guest, emailVerified: true },
    ]);
    const token = await createAuthToken("o", "verify_email", 1440);
    const path = "/verify-email?token=" + token;
    fail = 451;
    assert.equal(await accountMail("verify", to, path), false);
    const job = await queue.findOne({ state: "queued" });
    assert.ok(job?.sealed && !JSON.stringify(job).includes(token));
    await queue.updateMany({ state: "queued" }, { $set: { next: new Date(0) } });
    await Promise.all([drain(), drain()]);
    assert.equal(await accountMail("verify", to, path), true);
    assert.equal(messages.length, 1);
    await users.updateOne({ id: "o" }, { $set: { emailVerified: true } });
    await Promise.all([welcome("o"), welcome("o")]);
    assert.equal(messages.length, 2);
    const reset = await createAuthToken("o", "reset_password", 30);
    assert.equal(await accountMail("reset", to, "/reset-password?token=" + reset), true);
    const workspaceId = "w",
      day = "2027-01-01";
    await db.collection("workspaces").insertOne({ id: workspaceId, name: "Launch" });
    const members = db.collection("workspace_members");
    await members.insertMany([
      { workspaceId, userId: "o", role: "owner", status: "active" },
      { workspaceId, userId: "g", role: "member", status: "active" },
    ]);
    await db.collection("workspace_invitations").insertOne({
      workspaceId,
      email: guest,
      tokenHash: hashToken("abc"),
      expiresAt: new Date(Date.now() + 100000),
    });
    assert.ok(
      await enqueue({ kind: "invite", to: guest, path: "/invite/abc", workspaceId }, "abc"),
    );
    const data = empty();
    data.tasks.push({
      id: "t",
      key: "T1",
      owner: "g",
      title: "Publish",
      due: day,
      status: "To do",
    } as (typeof data.tasks)[number]);
    const risk = {
      id: "r",
      state: "Pending",
      task: "t",
      changes: [],
      until: day,
    } as unknown as Risk;
    data.risks.push(risk);
    const boards = db.collection<{ _id: string; data: typeof data }>("team_boards");
    await boards.insertOne({ _id: workspaceId, data });
    await teamMail(workspaceId, data, { risk });
    await teamMail(workspaceId, data, { day, metrics: ["1 open task"] });
    await teamMail(workspaceId, data, { day, metrics: ["1 open task"] });
    assert.equal(await drain(), 4);
    assert.equal(messages.length, 8);
    assert.equal(messages.filter((m) => m.to === guest).length, 3);
    assert.equal((await queue.distinct("kind", { state: "accepted" })).length, 7);
    for (const m of messages) {
      assert.match(m.raw, /multipart\/alternative/i);
      assert.match(m.raw, /text\/html/i);
      assert.match(m.raw, /text\/plain/i);
      assert.match(m.raw, /From: Strata/);
    }
    risk.state = "Approved";
    await boards.updateOne({ _id: workspaceId }, { $set: { data } });
    data.version++;
    await teamMail(workspaceId, data, { risk });
    await drain();
    assert.equal(messages.length, 9);
    assert.equal(messages.at(-1)!.to, guest);
    risk.state = "Rejected";
    data.version++;
    await teamMail(workspaceId, data, { risk });
    await members.updateOne({ userId: "o" }, { $set: { emailPreferences: { weekly: false } } });
    await teamMail(workspaceId, data, { day: "2027-01-02", metrics: ["Suppressed"] });
    await members.deleteOne({ userId: "g" });
    await enqueue(
      { kind: "invite", to: guest, path: "/invite/unknown", workspaceId },
      "missing",
      false,
    );
    await drain();
    assert.equal(await queue.countDocuments({ state: "cancelled" }), 3);
    fail = 550;
    await welcome("g");
    assert.equal(await queue.countDocuments({ state: "failed" }), 1);
    assert.equal(await queue.countDocuments({ sealed: { $exists: true } }), 0);
    const out = "test-results/email-preview";
    mkdirSync(out, { recursive: true });
    for (const kind of (await queue.distinct("kind")) as MailKind[]) {
      const body = renderMail(
        {
          kind,
          path: "/app",
          to,
          ...(["weekly", "deadline", "approval", "invite"].includes(kind)
            ? { workspace: "Atlas / Product team" }
            : {}),
          details:
            kind === "weekly"
              ? ["12 tasks completed this week", "3 tasks due by Friday", "1 decision needs review"]
              : undefined,
        },
        "https://strata.example.invalid",
      );
      writeFileSync(out + "/" + kind + ".html", body.html);
    }
    console.log(
      "PASS 7 workflows, MIME, retry, concurrent claims, deduplication, recipient permissions, decision outcomes, cancellation, permanent failure, encrypted queue and cleanup.",
    );
  } finally {
    await db.dropDatabase();
    server.close();
  }
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
