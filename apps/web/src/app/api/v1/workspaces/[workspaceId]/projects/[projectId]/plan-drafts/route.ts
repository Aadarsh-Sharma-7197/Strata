import { NextResponse } from "next/server";
import { z } from "zod";
import { generatePlanDraft } from "@strata/ai";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const PlanDraftBody = z.object({
  briefText: z.string().min(1).max(12000),
  sourceRevision: z.number().int().positive().default(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; projectId: string }> },
) {
  try {
    const { workspaceId, projectId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = PlanDraftBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid brief payload." } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const existingTasks = store.listTasks(ctx, projectId);
    const draft = await generatePlanDraft({
      requestedMode:"fixture",
      runId: `run_${Date.now().toString(36)}`,
      userId: ctx.userId,
      briefText: parsed.data.briefText,
      sourceRevision: parsed.data.sourceRevision,
      existingTasks,
    });
    return NextResponse.json({ draft });
  } catch (err) {
    return jsonError(err);
  }
}
