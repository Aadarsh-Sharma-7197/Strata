import { tracked } from "@/lib/run-ledger";
import { drain, teamMail } from "@/lib/mail-outbox";
import { apply } from "@/lib/team";
import { commits } from "@/lib/imports";
import { records } from "@/lib/retrieval";
import { syncRecords } from "@/lib/record-index";
import { restore, commit } from "@/lib/revisions";
import { snapshot } from "@/lib/reports";
import { Inngest } from "inngest";
import { serve } from "inngest/next";
import { getMongoDb } from "@strata/db";
const client = new Inngest({ id: "strata" });
const reminders = client.createFunction(
  { id: "due-today", retries: 2 },
  { cron: "0 8 * * *" },
  async ({ step, event }) => {
    const stamp = event.ts || Date.now();
    let cursor = "",
      updated = 0;
    for (let n = 0; ; n++) {
      const ids: string[] = await step.run("batch-" + n, async () => {
        const db = await getMongoDb();
        return (
          await db
            .collection<{ _id: string }>("team_boards")
            .find({ _id: { $gt: cursor } }, { projection: { _id: 1 } })
            .sort({ _id: 1 })
            .limit(25)
            .toArray()
        ).map((row) => row._id);
      });
      if (!ids.length) break;
      for (const id of ids) {
        updated += await step.run("review-" + id, async () => {
          const db = await getMongoDb();
          return tracked(id, "system", "Scheduled workspace review", async () => {
            const board = await db
              .collection<{ _id: string; data: import("@/lib/team").Data }>("team_boards")
              .findOne({ _id: id });
            if (!board) return 0;
            const ws = await db.collection("workspaces").findOne({ id: board._id });
            if (!ws || ws.archivedAt) return 0;
            const today = new Intl.DateTimeFormat("sv-SE", { timeZone: ws.timezone }).format(
              new Date(stamp),
            );
            board.data = await restore(db, board._id, board.data);
            if (await db.collection("index_repairs").findOne({ workspace: id })) {
              await tracked(id, "system", "Repair search index", () =>
                syncRecords(db, id, board.data),
              );
              await db
                .collection("index_repairs")
                .deleteMany({ workspace: id, version: { $lte: board.data.version } });
            }
            for (const project of board.data.projects) {
              if (!project.repo) continue;
              const res = await tracked(id, "system", "Read public commits", () =>
                fetch("https://api.github.com/repos/" + project.repo + "/commits?per_page=12", {
                  cache: "no-store",
                  signal: AbortSignal.timeout(7000),
                }),
              ).catch(() => null);
              if (!res?.ok) {
                console.warn("Public commit import unavailable", res?.status);
                continue;
              }
              const known = new Set(
                board.data.notes.filter((n) => n.project === project.id).map((n) => n.ref),
              );
              const items = commits(project.repo, await res.json()).filter(
                (r) => !known.has(r.ref),
              );
              if (!items.length) continue;
              const before = records(board.data),
                version = board.data.version;
              apply(
                board.data,
                { kind: "import", project: project.id, items },
                { id: "system", name: "Strata", role: "member" },
                [],
              );
              if (!(await commit(db, board._id, version, board.data)))
                throw Error("Retry concurrent import");
              await syncRecords(db, board._id, board.data, before);
            }
            const monday = new Date(today + "T12:00:00Z").getUTCDay() === 1;
            if (monday) await snapshot(board._id, board.data, "system", today);
            const report = monday
              ? await db
                  .collection<{ _id: string; metrics: string[] }>("weekly_reports")
                  .findOne({ _id: board._id + "/" + today })
              : null;
            await teamMail(board._id, board.data, { day: today, metrics: report?.metrics });
            const due = board.data.tasks.filter((t) => t.due === today && t.status !== "Done");
            if (!due.length) return 0;
            if (board.data.history.some((h) => h.id === "due-" + today)) return 0;
            const prior = board.data.version++;
            board.data.history.unshift({
              actor: "system",
              id: "due-" + today,
              at: new Date().toISOString(),
              target: due[0]!.id,
              text:
                "Due today · " +
                due
                  .map((t) => t.title)
                  .join(", ")
                  .slice(0, 260),
            });
            if (!(await commit(db, board._id, prior, board.data)))
              throw Error("Retry concurrent reminder");
            return 1;
          });
        });
      }
      cursor = ids[ids.length - 1]!;
      if (ids.length < 25) break;
    }
    return { updated };
  },
);
const mailWorker = client.createFunction(
  { id: "strata-mail-outbox", retries: 1 },
  { cron: "*/5 * * * *" },
  async () => ({ processed: await drain() }),
);
const handlers = serve({ client, functions: [reminders, mailWorker] });
const unavailable = () =>
  Response.json({ message: "Scheduled reminders are not configured." }, { status: 503 });
const ready = Boolean(process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY);
export const GET = ready ? handlers.GET : unavailable;
export const POST = ready ? handlers.POST : unavailable;
export const PUT = ready ? handlers.PUT : unavailable;
