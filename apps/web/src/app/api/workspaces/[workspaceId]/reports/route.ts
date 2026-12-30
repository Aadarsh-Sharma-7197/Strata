import {usageStatus} from "@/lib/usage";
import { mailReady } from "@/lib/delivery";
import { z } from "zod";
import { recentRuns, coverage, tracked } from "@/lib/run-ledger";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { access, readData } from "@/lib/board-server";
import { snapshot } from "@/lib/reports";
import { getMongoDb } from "@strata/db";
import { jsonError } from "@/lib/api-utils";
export async function POST(req: Request, c: { params: Promise<{ workspaceId: string }> }) {
  try {
    const u = await getAuthenticatedUser();
    if (!u) return Response.json({}, { status: 401 });
    const { workspaceId: w } = await c.params,
      { workspace } = await access(w, u.id),
      db = await getMongoDb();
    const { mode, settings } = await req.json();
    if(mode==="usage"){
 const failures=workspace.role==="owner"?await db.collection("operation_runs").countDocuments({workspace:w,state:"Failed",started:{$gte:new Date(Date.now()-86400000)}}):0;
 return Response.json({...await usageStatus(u.id),failures},{headers:{"Cache-Control":"private,no-store"}})
 }
    if (mode === "email") {
      const filter = { workspaceId: w, userId: u.id, status: "active" };
      const store = db.collection("workspace_members");
      if (settings !== undefined) {
        const parsed = z
          .object({ deadline: z.boolean(), approval: z.boolean(), weekly: z.boolean() })
          .strict()
          .safeParse(settings);
        if (!parsed.success) return Response.json({}, { status: 422 });
        await store.updateOne(filter, { $set: { emailPreferences: parsed.data } });
      }
      const member = await store.findOne(filter);
      if (!member) return Response.json({}, { status: 403 });
      return Response.json({
        settings: { deadline: true, approval: true, weekly: true, ...member.emailPreferences },
        enabled: !!(
          mailReady() &&
          process.env.INNGEST_EVENT_KEY &&
          process.env.INNGEST_SIGNING_KEY
        ),
      });
    }
    if (mode === "coverage") {
      if (!["owner", "admin"].includes(workspace.role)) return Response.json({}, { status: 403 });
      return Response.json(await coverage(w), { headers: { "Cache-Control": "private,no-store" } });
    }
    if (mode === "activity") {
      if (!["owner", "admin"].includes(workspace.role)) return Response.json({}, { status: 403 });
      return Response.json(
        { runs: await recentRuns(w) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const respond = async () => {
      if (mode !== "list" && workspace.role !== "owner") return Response.json({}, { status: 403 });
      let message = "";
      if (mode === "enable" || mode === "disable") {
        await db.collection("workspaces").updateOne(
          { id: w, ownerId: u.id },
          {
            $set: {
              weeklyAI: mode === "enable",
              weeklyConsentAt: new Date(),
              weeklyConsentBy: u.id,
            },
          },
        );
        message =
          mode === "enable" ? "AI sharing enabled for future snapshots." : "AI sharing stopped.";
      }
      if (mode === "save")
        message = await snapshot(
          w,
          await readData(w, u.id),
          u.id,
          new Intl.DateTimeFormat("sv-SE", { timeZone: workspace.timezone }).format(new Date()),
        );
      const reports = await db
        .collection("weekly_reports")
        .find({ workspace: w }, { projection: { day: 1, metrics: 1, summary: 1, sources: 1 } })
        .sort({ day: -1 })
        .limit(12)
        .toArray();
      return Response.json({
        reports,
        message,
        enabled: !!(await db.collection("workspaces").findOne({ id: w, weeklyAI: true })),
      });
    };
    if (mode === "list") return await respond();
    if (!["enable", "disable", "save"].includes(mode)) return Response.json({}, { status: 400 });
    return await tracked(
      w,
      u.id,
      mode === "save"
        ? "Save weekly report"
        : mode === "enable"
          ? "Enable weekly AI"
          : "Disable weekly AI",
      respond,
    );
  } catch (e) {
    return jsonError(e);
  }
}
