import { NextResponse } from "next/server";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId") ?? undefined;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const proposals = store.listProposals(ctx, projectId);
    return NextResponse.json({ proposals });
  } catch (err) {
    return jsonError(err);
  }
}
