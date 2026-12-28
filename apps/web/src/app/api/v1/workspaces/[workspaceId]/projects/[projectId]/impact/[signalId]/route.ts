import { NextResponse } from "next/server";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string; projectId: string; signalId: string }> },
) {
  try {
    const { workspaceId, projectId, signalId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const impact = store.getImpact(ctx, projectId, signalId);
    return NextResponse.json(impact);
  } catch (err) {
    return jsonError(err);
  }
}
