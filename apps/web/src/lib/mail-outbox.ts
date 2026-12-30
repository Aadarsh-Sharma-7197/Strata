import { tracked } from "./run-ledger";
import { root, restore } from "./revisions";
import { createHash, createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { getMongoDb, hashToken } from "@strata/db";
import type { Db } from "mongodb";
import { mailReady, provider, sendMail } from "./delivery";
import type { Mail } from "./email-template";
import type { Data, Risk } from "./team";

type Payload = Mail & {
  workspaceId?: string;
  userId?: string;
  riskId?: string;
  until?: string;
  day?: string;
  reviewerOnly?: boolean;
};
type Status = "queued" | "sending" | "accepted" | "failed" | "cancelled";
type Job = {
  _id: string;
  kind: Mail["kind"];
  state: Status;
  attempts: number;
  created: Date;
  updated: Date;
  next: Date;
  expires: Date;
  purge: Date;
  sealed?: string;
  lease?: string;
  provider: string;
};
const jobs = (db: Db) => db.collection<Job>("mail_outbox");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function key() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) throw Error("Email queue requires AUTH_SECRET");
  return createHash("sha256")
    .update("strata/mail/v1:" + secret)
    .digest();
}
function seal(payload: Payload, id: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(id));
  return Buffer.concat([
    iv,
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
function open(job: Job): Payload {
  const bytes = Buffer.from(job.sealed!, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(job._id));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(
    Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString(),
  );
}
const initialized = new WeakMap<Db, Promise<unknown>>();
async function prepare(db: Db) {
  if (!initialized.has(db))
    initialized.set(
      db,
      jobs(db)
        .createIndexes([
          { key: { state: 1, next: 1 } },
          { key: { purge: 1 }, expireAfterSeconds: 0 },
        ])
        .catch((e) => {
          initialized.delete(db);
          throw e;
        }),
    );
  await initialized.get(db);
}
async function eligible(db: Db, p: Payload) {
  if (p.kind === "verify" || p.kind === "reset" || p.kind === "invite") {
    const tokenHash = hashToken(
      decodeURIComponent(
        p.kind === "invite" ? p.path.split("/").pop()! : p.path.split("token=")[1]!,
      ),
    );
    const expiresAt = { $gt: new Date() };
    if (p.kind === "invite")
      return !!(await db.collection("workspace_invitations").findOne({
        workspaceId: p.workspaceId,
        tokenHash,
        acceptedAt: null,
        expiresAt,
        revokedAt: null,
        revoked: { $ne: true },
        email: p.to.toLowerCase(),
      }));
    const token = await db.collection("auth_tokens").findOne({
      tokenHash,
      purpose: p.kind === "verify" ? "verify_email" : "reset_password",
      usedAt: null,
      expiresAt,
    });
    return (
      !!token &&
      !!(await db.collection("users").findOne({
        id: token.userId,
        email: p.to.toLowerCase(),
        ...(p.kind === "verify" ? { emailVerified: false } : {}),
      }))
    );
  }
  if (!p.userId) return false;
  const user = await db
    .collection("users")
    .findOne({ id: p.userId, emailVerified: true, email: p.to });
  if (!user) return false;
  if (p.kind === "welcome") return true;
  if (!p.workspaceId) return false;
  const member = await db
    .collection("workspace_members")
    .findOne({ workspaceId: p.workspaceId, userId: p.userId, status: "active" });
  if (
    !member ||
    member.emailPreferences?.[p.kind] === false ||
    (p.reviewerOnly && !["owner", "admin"].includes(member.role))
  )
    return false;
  if (p.kind === "approval" || p.kind === "deadline") {
    const saved = await root(db, p.workspaceId);
    if (!saved) return false;
    const data = await restore(db, p.workspaceId, saved);
    if (p.kind === "approval")
      return data.risks.some(
        (r) => r.id === p.riskId && r.state === p.outcome && r.until === p.until,
      );
    const due = data.tasks.filter(
      (t) => t.owner === p.userId && t.due === p.day && t.status !== "Done",
    );
    if (!due.length) return false;
    p.details = [
      p.day + " · " + due.length + " due",
      ...due.slice(0, 7).map((t) => t.key + " · " + t.title),
    ];
  }
  return true;
}

async function dispatch(db: Db, id?: string) {
  const now = new Date(),
    lease = randomUUID();
  const job = await jobs(db).findOneAndUpdate(
    {
      ...(id ? { _id: id } : {}),
      state: { $in: ["queued", "sending"] },
      next: { $lte: now },
      provider: provider(),
    },
    {
      $set: { state: "sending", lease, updated: now, next: new Date(+now + 120000) },
      $inc: { attempts: 1 },
    },
    { returnDocument: "after", sort: { next: 1 } },
  );
  if (!job) return null;
  let state: Status = "failed";
  try {
    const payload = open(job);
    if (job.expires <= now || !(await eligible(db, payload))) state = "cancelled";
    else if (job.attempts <= 3) {
      const result = payload.workspaceId
        ? await tracked(
            payload.workspaceId,
            "system",
            "Send " + payload.kind + " email",
            async () => {
              const sent = await sendMail(payload, job._id);
              if (sent !== "accepted")
                throw Object.assign(Error("Delivery failed"), { temporary: sent === "temporary" });
              return sent;
            },
          ).catch((err) => (err?.temporary === false ? "failed" : "temporary"))
        : await sendMail(payload, job._id);
      state =
        result === "accepted"
          ? "accepted"
          : result === "temporary" && job.attempts < 3
            ? "queued"
            : "failed";
    }
  } catch {
    state = job.attempts < 3 ? "queued" : "failed";
  }
  const next = new Date(Date.now() + job.attempts * 60000);
  await jobs(db).updateOne(
    { _id: job._id, lease },
    {
      $set: {
        updated: new Date(),
        next,
        state,
        ...(state === "queued" ? {} : { purge: new Date(Date.now() + 30 * 86400000) }),
      },
      $unset: state === "queued" ? { lease: "" } : { lease: "", sealed: "" },
    },
  );
  return state;
}

export async function enqueue(mail: Payload, event: string, immediate = true) {
  if (!mailReady()) return false;
  try {
    const db = await getMongoDb();
    await prepare(db);
    const id = hash(JSON.stringify([mail.kind, event, mail.to.toLowerCase()]));
    const now = new Date();
    const result = await jobs(db).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          kind: mail.kind,
          provider: provider(),
          attempts: 0,
          state: "queued",
          created: now,
          updated: now,
          next: now,
          expires: new Date(+now + (mail.kind === "reset" ? 30 : 1440) * 60000),
          purge: new Date(+now + (mail.kind === "reset" ? 30 : 1440) * 60000),
          sealed: seal(mail, id),
        },
      },
      { upsert: true },
    );
    if (!immediate) return true;
    if (!result.upsertedCount) return (await jobs(db).findOne({ _id: id }))?.state === "accepted";
    return (await dispatch(db, id)) === "accepted";
  } catch {
    console.warn("Email dispatch unavailable", mail.kind);
    return false;
  }
}
export async function drain(limit = 12) {
  if (!mailReady()) return 0;
  const db = await getMongoDb();
  await prepare(db);
  let total = 0;
  const until = Date.now() + 18000;
  while (total < limit && Date.now() < until) {
    const state = await dispatch(db);
    if (!state) break;
    total++;
  }
  return total;
}
export function accountMail(kind: "reset" | "verify", to: string, path: string) {
  return enqueue({ kind, to, path }, hash(path));
}
export async function welcome(userId: string) {
  if (!mailReady()) return;
  try {
    const user = await (
      await getMongoDb()
    )
      .collection("users")
      .findOne({ id: userId, emailVerified: true });
    if (user) await enqueue({ kind: "welcome", to: user.email, userId, path: "/app" }, userId);
  } catch {
    console.warn("Welcome email unavailable");
  }
}

export async function teamMail(
  workspaceId: string,
  data: Data,
  event: { day: string; metrics?: string[] } | { risk: Risk },
) {
  if (!mailReady()) return;
  const db = await getMongoDb();
  const ws = await db.collection("workspaces").findOne({ id: workspaceId });
  if (!ws) return;
  const members = await db
    .collection("workspace_members")
    .find({ workspaceId, status: "active" })
    .toArray();
  const users = await db
    .collection("users")
    .find(
      { id: { $in: members.map((m) => m.userId) }, emailVerified: true },
      { projection: { id: 1, email: 1 } },
    )
    .toArray();
  const root = "/app/w/" + encodeURIComponent(workspaceId) + "#";
  for (const user of users) {
    const preferences = members.find((m) => m.userId === user.id)?.emailPreferences;
    const common = { workspaceId, workspace: ws.name, userId: user.id, to: user.email };
    if ("risk" in event) {
      const r = event.risk;
      if (preferences?.approval === false || r.state === "Outdated") continue;
      const pending = r.state === "Pending";
      const role = members.find((m) => m.userId === user.id)?.role;
      const involved =
        user.id === data.messages.find((m) => m.id === r.messageId)?.actor ||
        data.tasks.some(
          (t) => t.owner === user.id && (t.id === r.task || r.changes.some((c) => c.id === t.id)),
        );
      if (pending ? !["admin", "owner"].includes(role) : !involved) continue;
      await enqueue(
        {
          ...common,
          kind: "approval",
          reviewerOnly: pending,
          riskId: r.id,
          until: r.until,
          outcome: r.state,
          path: root + "Approvals",
          details: [
            data.tasks.find((t) => t.id === r.task)?.title || "Schedule update",
            r.changes.length + " affected tasks",
            "Handoff · " + r.until,
          ],
        },
        workspaceId + "/" + r.id + "/" + data.version,
        false,
      );
    } else {
      const key = workspaceId + "/" + event.day;
      if (preferences?.weekly !== false && event.metrics)
        await enqueue(
          { ...common, kind: "weekly", path: root + "Overview", details: event.metrics },
          key,
          false,
        );
      const due = data.tasks.filter(
        (t) => t.owner === user.id && t.due === event.day && t.status !== "Done",
      );
      if (preferences?.deadline !== false && due.length)
        await enqueue(
          {
            ...common,
            kind: "deadline",
            day: event.day,
            path: root + "My%20tasks",
            details: [
              event.day + " · " + due.length + " due",
              ...due.slice(0, 7).map((t) => t.key + " · " + t.title),
            ],
          },
          key,
          false,
        );
    }
  }
}
