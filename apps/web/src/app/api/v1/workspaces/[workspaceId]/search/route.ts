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
    const q = url.searchParams.get("q") ?? "";
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const result = store.search(ctx, q);
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
