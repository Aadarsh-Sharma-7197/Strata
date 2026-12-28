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
    const { mode } = await req.json();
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
  } catch (e) {
    return jsonError(e);
  }
}
