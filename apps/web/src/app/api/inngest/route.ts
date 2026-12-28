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
  async () => {
    const db = await getMongoDb();
    let updated = 0;
    for await (const board of db
      .collection<{ _id: string; data: import("@/lib/team").Data }>("team_boards")
      .find({})) {
      const ws = await db.collection("workspaces").findOne({ id: board._id });
      if (!ws) continue;
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: ws.timezone }).format(new Date());
      board.data = await restore(db, board._id, board.data);
      for (const project of board.data.projects) {
        if (!project.repo) continue;
        const res = await fetch(
          "https://api.github.com/repos/" + project.repo + "/commits?per_page=12",
          { cache: "no-store", signal: AbortSignal.timeout(7000) },
        );
        if (!res.ok) {
          console.warn("Public commit import unavailable", res.status);
          continue;
        }
        const known = new Set(
          board.data.notes.filter((n) => n.project === project.id).map((n) => n.ref),
        );
        const items = commits(project.repo, await res.json()).filter((r) => !known.has(r.ref));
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
      if (new Date(today + "T12:00:00Z").getUTCDay() === 1)
        await snapshot(board._id, board.data, "system", today);
      const due = board.data.tasks.filter((t) => t.due === today && t.status !== "Done");
      if (!due.length) continue;
      if (board.data.history.some((h) => h.id === "due-" + today)) continue;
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
      updated++;
    }
    return { updated };
  },
);
const handlers = serve({ client, functions: [reminders] });
const unavailable = () =>
  Response.json({ message: "Scheduled reminders are not configured." }, { status: 503 });
const ready = Boolean(process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY);
export const GET = ready ? handlers.GET : unavailable;
export const POST = ready ? handlers.POST : unavailable;
export const PUT = ready ? handlers.PUT : unavailable;
