import { NextResponse } from "next/server";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; messageId: string }> },
) {
  try {
    const { workspaceId, messageId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const message = store.toggleHeartReaction(ctx, messageId);
    return NextResponse.json({ message });
  } catch (err) {
    return jsonError(err);
  }
}
