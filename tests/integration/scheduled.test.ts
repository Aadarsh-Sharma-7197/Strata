// @vitest-environment node
import { it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getMongoDb } from "@strata/db";
import { empty, apply, type Data } from "../../apps/web/src/lib/team";
import { coverage } from "../../apps/web/src/lib/run-ledger";
const { jobs } = vi.hoisted(() => ({
  jobs: new Map<string, (ctx: unknown) => Promise<unknown>>(),
}));
vi.mock("inngest", () => ({
  Inngest: class {
    createFunction(
      options: { id: string },
      _trigger: unknown,
      handler: (ctx: unknown) => Promise<unknown>,
    ) {
      jobs.set(options.id, handler);
      return handler;
    }
  },
}));
vi.mock("inngest/next", () => ({ serve: () => ({}) }));
vi.mock("../../apps/web/src/lib/usage", () => ({ aiBudget: async () => false }));
it.runIf(process.env.STRATA_TEST_ISOLATED === "1")(
  "runs two daily cycles across two pages of tenants, retries safely and honors local dates",
  async () => {
    expect(process.env.MONGODB_URI).toMatch(/^mongodb:\/\/127\.0\.0\.1:\d+\/\w+$/);
    const name = "scheduled_" + randomUUID().replaceAll("-", "");
    vi.stubEnv("MONGODB_DB_NAME", name);
    vi.stubEnv("STRATA_TEST_SMTP_PORT", "");
    vi.stubEnv("STRATA_AI_MODE", "fixture");
    const db = await getMongoDb();
    expect(db.databaseName).toBe(name);
    try {
      await import("../../apps/web/src/app/api/inngest/route");
      const boards = db.collection<{ _id: string; data: Data }>("team_boards");
      const actor = { id: "a", role: "owner", name: "Ana" };
      for (let i = 0; i < 26; i++) {
        const id = "w" + i,
          data = empty(),
          project = apply(data, { kind: "project", title: "Team " + i }, actor, [actor]);
        apply(
          data,
          { kind: "task", project, title: "Due " + id, due: i % 2 ? "2027-01-03" : "2027-01-04" },
          actor,
          [actor],
        );
        await boards.insertOne({ _id: id, data });
        await db
          .collection("workspaces")
          .insertOne({ id, timezone: i % 2 ? "Pacific/Honolulu" : "Asia/Kolkata" });
      }
      await db.collection("index_repairs").insertOne({ workspace: "w0", version: 2 });
      const ctx = {
        event: { ts: Date.parse("2027-01-04T08:00:00Z") },
        step: { run: (_name: string, fn: () => unknown) => fn() },
      };
      const daily = jobs.get("due-today")!;
      expect(await daily(ctx)).toEqual({ updated: 26 });
      expect(await daily(ctx)).toEqual({ updated: 0 });
      expect(await db.collection("weekly_reports").countDocuments()).toBe(13);
      expect(await db.collection("index_repairs").countDocuments()).toBe(0);
      expect(await db.collection("work_search").countDocuments({ workspace: "w0" })).toBe(2);
      for (let i = 0; i < 26; i++) {
        const workspace = "w" + i,
          board = await boards.findOne({ _id: workspace });
        expect(
          board?.data.history.filter((h) => h.id.startsWith("due-")).map((h) => h.text),
        ).toEqual(["Due today · Due " + workspace]);
        const totals = await coverage(workspace);
        expect(totals.percent).toBe(100);
        expect(totals.admitted).toBe(i === 0 ? 3 : 2);
      }
      expect(await jobs.get("strata-mail-outbox")!(ctx)).toEqual({ processed: 0 });
    } finally {
      await db.dropDatabase();
      vi.unstubAllEnvs();
    }
  },
  30000,
);
