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
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const projects = store.listProjects(ctx);
    return NextResponse.json({ projects, workspaceId });
  } catch (err) {
    return jsonError(err);
  }
}
