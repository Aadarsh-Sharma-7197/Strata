import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const ScenarioBody = z.object({
  constraints: z.array(
    z.object({
      taskId: z.string(),
      earliestFinishDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reason: z.string().default("Hypothetical scenario"),
    }),
  ),
  asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default("2027-03-02"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; projectId: string }> },
) {
  try {
    const { workspaceId, projectId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = ScenarioBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid scenario payload." } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const forecast = store.runScenario(ctx, projectId, parsed.data.constraints, parsed.data.asOfDate, true);
    return NextResponse.json({ forecast });
  } catch (err) {
    return jsonError(err);
  }
}
