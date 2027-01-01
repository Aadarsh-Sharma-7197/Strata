import { editTask, inverse, type Inverse } from "@/lib/assistant-operations";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getMongoDb, assertWorkspaceMember } from "@strata/db";
import { access, readData, writeData } from "@/lib/board-server";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { question, investigate, intent } from "@/lib/investigate";
import { scenario, simulate, decision, confirmed, type Plan } from "@/lib/intelligence-schedule";
import { tracked } from "@/lib/run-ledger";
import { allow, limited, aiBudget } from "@/lib/usage";
import { semanticSearch } from "@/lib/semantic";
import { answer, draftCommand } from "@/lib/answers";
import { jsonError } from "@/lib/api-utils";
import type { Action, Data } from "@/lib/team";
import { privateSource } from "@/lib/imports";
const version = z.number().int().nonnegative();
const key = z.string().uuid();
const request = z.discriminatedUnion("op", [
  z.object({ op: z.literal("edit"), version, question }).strict(),
  z.object({ op: z.literal("translate"), version, question }).strict(),
  z.object({ op: z.literal("undo"), key }).strict(),
  z.object({ op: z.literal("history"), project: z.string().max(120) }).strict(),
  z.object({ op: z.literal("forget"), project: z.string().max(120) }).strict(),
  z.object({ op: z.literal("metrics") }).strict(),
  z
    .object({
      op: z.literal("assign"),
      version,
      project: z.string().max(120),
      task: z.string().max(120),
      owner: z.string().max(120),
    })
    .strict(),
  z.object({ op: z.literal("ask"), question, version }),
  z.object({ op: z.literal("preview"), scenario, version }),
  z.object({ op: z.literal("save"), scenario, version, name: z.string().trim().min(1).max(64) }),
  z.object({ op: z.literal("list"), project: z.string().max(120) }),
  z.object({ op: z.literal("discard"), key }),
  z.object({ op: z.literal("rename"), key, name: z.string().trim().min(1).max(64) }),
  z
    .object({
      op: z.literal("confirm"),
      key,
      choice: z.enum(["Approve", "Reject", "Submit", "Create", "Assign", "Edit"]),
    })
    .strict(),
  z.object({
    op: z.literal("actions"),
    version,
    project: z.string().max(120),
    note: z.string().max(120),
    titles: z.array(z.string().trim().min(1).max(200)).min(1).max(12),
  }),
  z.object({ op: z.literal("feedback"), helpful: z.boolean() }),
]);
type Ticket = {
  _id: string;
  workspace: string;
  actor: string;
  version: number;
  expires: Date;
  name?: string;
  edit?: { question: z.infer<typeof question>; summary: string };
  undo?: Inverse;
  plan?: Plan;
  assignment?: {
    project: string;
    task: string;
    title: string;
    from: string;
    owner: string;
    to: string;
  };
  meeting?: { note: string; project: string; titles: string[] };
  snapshot?: {
    calendar: string;
    tasks: {
      id: string;
      due: string;
      after: string[];
      duration?: number;
      owner: string;
      status: string;
    }[];
  };
  used?: boolean;
};
const headers = { "Cache-Control": "private, no-store" };
const json = (value: unknown, status = 200) => Response.json(value, { headers, status });
const stale = () =>
  json({ message: "This preview is outdated or already used. Refresh and recalculate." }, 409);
const forbidden = () => json({ message: "Only an owner or admin can make this decision." }, 403);
export async function POST(req: Request, c: { params: Promise<{ workspaceId: string }> }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return json({ message: "Sign in again." }, 401);
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      req.headers.get("sec-fetch-site") === "cross-site" ||
      Number(req.headers.get("content-length")) > 16000
    )
      return json({}, 400);
    const parsed = request.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ message: "Check the requested dates and project." }, 422);
    const q = parsed.data,
      { workspaceId: w } = await c.params,
      uid = user.id;
    const { workspace, members } = await access(w, uid),
      actor = members.find((m) => m.id === uid);
    if (!actor) return json({}, 403);
    if (!(await allow("intelligence:" + w + ":" + uid, 60, 60000))) return limited();
    const db = await getMongoDb(),
      scope = { workspace: w, actor: uid };
    const tickets = db.collection<Ticket>("assistant_previews");
    const live = { ...scope, expires: { $gt: new Date() }, used: { $ne: true } };
    const admin = ["owner", "admin"].includes(actor.role);
    const operation =
      q.op === "feedback"
        ? q.helpful
          ? "Helpful"
          : "Needs improvement"
        : q.op === "confirm"
          ? q.choice
          : q.op;
    return await tracked(
      w,
      uid,
      "Assistant · " + operation,
      async (run) => {
        const turns = db.collection("assistant_turns");
        if (q.op === "metrics") {
          if (!admin) return forbidden();
          const since = new Date(Date.now() - 7 * 86400000);
          const counts = await db
            .collection("operation_runs")
            .aggregate([
              {
                $match: {
                  workspace: w,
                  started: { $gte: since },
                  operation: /^Assistant · /,
                  state: { $ne: "Started" },
                },
              },
              { $group: { _id: { op: "$operation", state: "$state" }, n: { $sum: 1 } } },
              { $sort: { "_id.op": 1 } },
            ])
            .toArray();
          const stats = await db
            .collection("assistant_timings")
            .aggregate([
              { $match: { workspace: w, at: { $gte: since } } },
              { $group: { _id: "$outcome", n: { $sum: 1 }, avg: { $avg: "$ms" } } },
            ])
            .toArray();
          return json({ counts, stats });
        }
        if (q.op === "history" || q.op === "forget") {
          const filter = { ...scope, project: q.project };
          if (q.op === "forget") {
            await turns.deleteMany(filter);
            return json({ ok: true });
          }
          if (!(await readData(w, uid)).projects.some((p) => p.id === q.project)) return stale();
          return json({
            items: await turns
              .find(
                { ...filter, expires: { $gt: new Date() } },
                { projection: { _id: 0, query: 1, summary: 1, at: 1, context: 1 } },
              )
              .sort({ at: -1 })
              .limit(20)
              .toArray(),
          });
        }
        if (q.op === "feedback") return json({ ok: true });
        if (q.op === "list") {
          const saved = await tickets
            .find({ ...live, name: { $exists: true }, "plan.input.project": q.project })
            .project<Ticket>({ snapshot: 0 })
            .sort({ expires: -1 })
            .limit(20)
            .toArray();
          return json({ items: saved.map((t) => ({ key: t._id, name: t.name, plan: t.plan })) });
        }
        if (q.op === "discard" || q.op === "rename") {
          const filter = { ...live, _id: q.key, name: { $exists: true } };
          const ok =
            q.op === "discard"
              ? (await tickets.deleteOne(filter)).deletedCount
              : (await tickets.updateOne(filter, { $set: { name: q.name } })).matchedCount;
          return ok ? json({ ok: true }) : stale();
        }
        const data = await readData(w, uid);
        if ("version" in q && q.version !== data.version) return stale();
        if (q.op === "translate") {
          if (!admin) return forbidden();
          if (
            !data.projects.some((p) => p.id === q.question.project) ||
            !q.question.ai ||
            process.env.STRATA_AI_MODE !== "gemini_free" ||
            !process.env.GEMINI_API_KEY ||
            !process.env.GEMINI_MODEL ||
            process.env.STRATA_ENV_MODE === "public_demo"
          )
            return json({ message: "Gemini drafting is unavailable. Use a task command." }, 422);
          if (!(await allow("assistant-model:" + w, 10, 86400000)) || !(await aiBudget(uid)))
            return limited();
          try {
            const command = await draftCommand(q.question.text, uid);
            const draft = command && editTask(data, q.question.project, command, q.question.task);
            if (draft) {
              await assertWorkspaceMember(w, uid);
              return json({ command, summary: draft.summary });
            }
          } catch {
            /* Never use unvalidated output. */
          }
          return json(
            {
              message: "Could not verify one task change. Try an exact task key and a single edit.",
            },
            422,
          );
        }
        if (q.op === "undo") {
          if (!admin) return forbidden();
          const row = await tickets.findOne({ ...live, _id: q.key, undo: { $exists: true } });
          if (!row?.undo || row.version !== data.version || data.history[0]?.id !== row.undo.run)
            return stale();
          if (
            !(await tickets.updateOne({ ...live, _id: q.key }, { $set: { used: true } }))
              .matchedCount
          )
            return stale();
          const restored = await writeData(
            w,
            uid,
            { kind: "assistantUndo", undo: row.undo },
            row.version,
          );
          const after = await readData(w, uid);
          if (
            after.history[0]?.id !== run ||
            !isDeepStrictEqual(after.tasks, restored.data.tasks) ||
            !isDeepStrictEqual(after.risks, restored.data.risks)
          )
            return stale();
          return json({
            verified: true,
            summary: "Previous board state restored. Activity retained.",
            target: restored.created,
          });
        }
        if (q.op === "ask") {
          const started = Date.now();
          let outcome = "Interrupted";
          const timings = db.collection("assistant_timings");
          await Promise.all([
            turns.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
            turns.createIndex({ workspace: 1, actor: 1, project: 1, at: -1 }),
            timings.createIndex({ at: 1 }, { expireAfterSeconds: 604800 }),
            timings.createIndex({ workspace: 1, at: -1 }),
          ]);
          const encoder = new TextEncoder(),
            stream = new ReadableStream({
              async start(controller) {
                const emit = (payload: unknown) => {
                  if (!req.signal.aborted)
                    controller.enqueue(encoder.encode(JSON.stringify(payload) + "\n"));
                };
                try {
                  const start = Date.now(),
                    topic = intent(q.question.text);
                  emit({ step: "Checking project records" });
                  let related: string[] = [];
                  if (topic === "search") {
                    emit({ step: "Finding related evidence" });
                    related = await semanticSearch(db, w, q.question.text)
                      .then((r) => r.results.map((s) => s.id))
                      .catch(() => []);
                  }
                  if (req.signal.aborted) return;
                  emit({ step: "Tracing dependencies and checking dates" });
                  const today = new Intl.DateTimeFormat("sv-SE", {
                    timeZone: workspace.timezone,
                  }).format(new Date());
                  const result = investigate(
                    data,
                    members,
                    uid,
                    today,
                    q.question,
                    related,
                    workspace.timezone,
                  );
                  if (q.question.ai && topic === "search" && result.refs.length) {
                    result.ai = "AI summary unavailable. The source excerpts are still available.";
                    if (
                      process.env.STRATA_AI_MODE === "gemini_free" &&
                      process.env.GEMINI_API_KEY &&
                      process.env.GEMINI_MODEL &&
                      process.env.STRATA_ENV_MODE !== "public_demo" &&
                      (await allow("assistant-model:" + w, 10, 86400000)) &&
                      (await aiBudget(uid))
                    ) {
                      emit({ step: "Checking the summary against excerpts" });
                      const sources = result.refs.map((r, i) => ({
                        id: "S" + i,
                        score: 1,
                        text: (r.title + " · " + r.detail).slice(0, 750),
                      }));
                      const a = await answer(data, q.question.text, uid, sources).catch(() => null);
                      if (a?.links.length) {
                        result.ai = a.text;
                        result.citations = a.links.map((l) => ({
                          id: result.refs[sources.findIndex((s) => s.id === l.id)]!.id,
                          quote: l.quote,
                        }));
                      }
                    }
                  }
                  await assertWorkspaceMember(w, uid);
                  if (req.signal.aborted) return;
                  outcome = result.citations?.length
                    ? "Gemini verified"
                    : result.ai
                      ? "Fallback"
                      : "Local";
                  await turns.insertOne(
                    {
                      ...scope,
                      at: new Date(),
                      expires: new Date(Date.now() + 30 * 86400000),
                      project: q.question.project,
                      query: q.question.text,
                      summary: result.text.slice(0, 800),
                      context: {
                        task: result.task ?? q.question.task,
                        selected: result.selected ?? q.question.selected,
                        noTransfer: result.noTransfer,
                        deadlineFirst: result.deadlineFirst,
                        estimate:
                          result.plans.find((p) => p.input.mode === result.selected)?.input.date ??
                          q.question.estimate,
                      },
                    },
                    { ignoreUndefined: true },
                  );
                  emit({ result, version: data.version, elapsed: Date.now() - start });
                } catch {
                  emit({
                    message:
                      "Couldn’t complete the investigation. Check the task, date and project, then retry.",
                  });
                } finally {
                  await timings
                    .insertOne({ workspace: w, at: new Date(), ms: Date.now() - started, outcome })
                    .catch(() => undefined);
                  controller.close();
                }
              },
            });
          return new Response(stream, {
            headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8" },
          });
        }
        if (q.op !== "confirm") {
          const saved = q.op === "save";
          const ticket: Ticket = {
            ...scope,
            _id: randomUUID(),
            version: data.version,
            expires: new Date(Date.now() + (saved ? 30 * 86400000 : 900000)),
          };
          if (q.op === "edit") {
            try {
              const change = editTask(data, q.question.project, q.question.text, q.question.task);
              if (!change) return stale();
              ticket.edit = { question: q.question, summary: change.summary };
            } catch {
              return stale();
            }
          } else if (q.op === "assign") {
            const task = data.tasks.find(
              (t) => t.project === q.project && t.id === q.task && t.status !== "Done",
            );
            const person = members.find((m) => m.id === q.owner);
            if (
              !task ||
              !person ||
              person.id === task.owner ||
              data.risks.some((r) => r.project === q.project && r.state === "Pending")
            )
              return stale();
            ticket.assignment = {
              task: task.id,
              project: q.project,
              title: task.title,
              from: members.find((m) => m.id === task.owner)?.name ?? "Unassigned",
              owner: person.id,
              to: person.name,
            };
          } else if (q.op === "actions") {
            const note = data.notes.find(
              (n) =>
                n.type === "Meetings" &&
                n.id === q.note &&
                n.project === q.project &&
                !privateSource(n.ref),
            );
            if (
              !note ||
              new Set(q.titles).size !== q.titles.length ||
              q.titles.some((title) =>
                data.tasks.some((t) => t.source === note.id && t.title === title),
              )
            )
              return json({ message: "Check the source and remove duplicate tasks." }, 422);
            ticket.meeting = { project: q.project, note: q.note, titles: q.titles };
          } else {
            try {
              ticket.plan = simulate(data, members, q.scenario);
            } catch {
              return json(
                {
                  message:
                    "Choose an open task and a later weekday. Check optional scope and assignees.",
                },
                422,
              );
            }
            if (saved) {
              if (!(await allow("saved-scenarios:" + w + ":" + uid, 30, 86400000)))
                return limited();
              ticket.name = q.name;
              ticket.snapshot = {
                calendar: "weekdays-v1",
                tasks: data.tasks
                  .filter((x) => x.project === q.scenario.project)
                  .map(({ id, due, after, duration, owner, status }) => ({
                    id,
                    due,
                    after,
                    duration,
                    owner,
                    status,
                  })),
              };
            }
          }
          await tickets.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
          await tickets.insertOne(ticket, { ignoreUndefined: true });
          return json({
            key: ticket._id,
            plan: ticket.plan,
            edit: ticket.edit?.summary,
            assignment: ticket.assignment,
            meeting: ticket.meeting,
            version: ticket.version,
          });
        }
        const filter = { ...live, _id: q.key, name: { $exists: false } };
        const t = await tickets.findOne(filter);
        if (!t || t.version !== data.version) return stale();
        if (!admin) return forbidden();
        const { plan, meeting } = t;
        let action: Action;
        if (t.edit && q.choice === "Edit") {
          const input = t.edit.question;
          const change = editTask(data, input.project, input.text, input.task);
          if (!change || change.summary !== t.edit.summary) return stale();
          action = change.action;
        } else if (t.assignment && q.choice === "Assign") {
          const a = t.assignment,
            task = data.tasks.find((task) => task.project === a.project && task.id === a.task);
          if (!task || !members.some((m) => m.id === a.owner && m.name === a.to)) return stale();
          action = { ...task, kind: "task", owner: a.owner };
        } else if (plan && q.choice !== "Assign" && q.choice !== "Edit") {
          if (q.choice === "Create" || plan.conflict) return stale();
          if (q.choice === "Submit") {
            if (
              plan.input.risk ||
              JSON.stringify(simulate(data, members, plan.input)) !== JSON.stringify(plan)
            )
              return stale();
            action = {
              kind: "message",
              task: plan.input.task,
              project: plan.input.project,
              body:
                "Proposed finish " +
                plan.input.date +
                " from a reviewed simulation. The estimate requires confirmation.",
              until: plan.input.date,
            };
          } else {
            try {
              action = decision(data, members, actor, plan, q.choice);
            } catch {
              return stale();
            }
          }
        } else if (meeting && q.choice === "Create") {
          const note = data.notes.find(
            (n) => n.project === meeting.project && n.id === meeting.note && n.type === "Meetings",
          );
          if (!note) return stale();
          action = {
            kind: "note",
            id: note.id,
            project: note.project,
            title: note.title,
            body: note.body,
            due: note.due,
            type: note.type,
            actions: meeting.titles,
          };
        } else return stale();
        if (
          req.signal.aborted ||
          !(await tickets.updateOne(filter, { $set: { used: true } })).matchedCount
        )
          return stale();
        const undo = inverse(
          data,
          action,
          run,
          plan?.impacts.map((c) => c.id),
        );
        const undoKey = randomUUID();
        await tickets.insertOne(
          {
            ...scope,
            _id: undoKey,
            version: undo.version,
            expires: new Date(Date.now() + 900000),
            undo,
          },
          { ignoreUndefined: true },
        );
        const verify = (persisted: Data, created: string) =>
          Boolean(
            t.edit && action.kind === "task"
              ? persisted.tasks.some(
                  (task) =>
                    task.id === created &&
                    Object.entries(action).every(
                      ([k, v]) =>
                        k === "kind" ||
                        v === undefined ||
                        isDeepStrictEqual(task[k as keyof typeof task], v),
                    ),
                )
              : t.assignment
                ? persisted.tasks.some(
                    (task) => task.id === t.assignment!.task && task.owner === t.assignment!.owner,
                  )
                : meeting
                  ? meeting.titles.every((title) =>
                      persisted.tasks.some(
                        (t) => t.source === meeting.note && t.title === title && t.owner === uid,
                      ),
                    )
                  : plan && q.choice === "Submit"
                    ? persisted.risks.some((r) => r.id === created && r.until === plan.input.date)
                    : plan &&
                      (q.choice === "Approve" || q.choice === "Reject") &&
                      confirmed(persisted, plan, uid, q.choice),
          );
        const saved = await writeData(w, uid, action, t.version, verify);
        const persisted = await readData(w, uid);
        const ok =
          persisted.history.some((e) => e.id === run && e.actor === uid) &&
          verify(persisted, saved.created);
        if (!ok && persisted.version === undo.version && persisted.history[0]?.id === run) {
          await tracked(w, uid, "Assistant · Verification rollback", async () => {
            await writeData(w, uid, { kind: "assistantUndo", undo }, undo.version);
          });
          return json(
            { message: "Verification failed. Board change reversed. Check activity." },
            409,
          );
        }
        if (!ok)
          return json(
            { message: "Could not verify the result. Open activity before retrying." },
            409,
          );
        return json({
          verified: true,
          undoKey,
          version: persisted.version,
          target: plan?.input.risk || saved.created,
          summary:
            q.choice === "Edit"
              ? "Task change verified."
              : q.choice === "Assign"
                ? "New assignment verified."
                : q.choice === "Approve"
                  ? plan!.impacts.length + " task changes verified."
                  : q.choice === "Submit"
                    ? "Sent for review. Committed dates are unchanged."
                    : q.choice === "Reject"
                      ? "Proposal rejected. Dates are unchanged."
                      : meeting!.titles.length +
                        (meeting!.titles.length === 1 ? " task" : " tasks") +
                        " created and verified.",
        });
      },
      { ...("version" in q ? { version: q.version } : {}) },
    );
  } catch (e) {
    return jsonError(e);
  }
}
