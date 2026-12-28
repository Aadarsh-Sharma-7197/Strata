import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const PostMessageBody = z.object({
  clientMessageId: z.string().min(1),
  text: z.string().min(1).max(4000),
  asOfTimestamp: z.string().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string; threadId: string }> },
) {
  try {
    const { workspaceId, threadId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const messages = store.listMessages(ctx, threadId);
    return NextResponse.json({ messages });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; threadId: string }> },
) {
  try {
    const { workspaceId, threadId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = PostMessageBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid message payload." } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const result = store.postMessage(ctx, threadId, parsed.data);
    return NextResponse.json(result, { status: result.deduplicated ? 200 : 201 });
  } catch (err) {
    return jsonError(err);
  }
}
