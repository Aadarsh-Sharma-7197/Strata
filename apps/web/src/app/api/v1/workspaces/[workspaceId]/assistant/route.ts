import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";
import { AssistantContextSchema } from "@/lib/assistant-contracts";
import {
  deleteAssistantConversation,
  listAssistantConversations,
  runAssistantTurn,
} from "@/lib/assistant-engine";

export const runtime = "nodejs";

const PostBodySchema = z.object({
  conversationId: z.string().max(120).optional(),
  message: z.string().trim().min(1).max(2000),
  context: AssistantContextSchema,
});

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const conversations = listAssistantConversations(ctx.workspaceId, ctx.userId);
    return NextResponse.json({ conversations });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const url = new URL(req.url);
    const conversationId = url.searchParams.get("conversationId") ?? "";
    if (!conversationId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Missing conversation." } },
        { status: 422 },
      );
    }
    const deleted = deleteAssistantConversation(ctx.workspaceId, ctx.userId, conversationId);
    return NextResponse.json({ deleted });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const parsed = PostBodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please enter a short message and try again." } },
        { status: 422 },
      );
    }

    const wantsStream = req.headers.get("accept")?.includes("text/event-stream");
    const safeContext = { ...parsed.data.context, workspaceId: ctx.workspaceId };

    if (!wantsStream) {
      const result = await runAssistantTurn({
        store,
        ctx,
        messageText: parsed.data.message,
        context: safeContext,
        conversationId: parsed.data.conversationId,
      });
      return NextResponse.json({
        conversationId: result.conversation.id,
        conversationTitle: result.conversation.title,
        message: result.message,
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
            );
          } catch {
            // Stream closed by client
          }
        };
        try {
          const result = await runAssistantTurn({
            store,
            ctx,
            messageText: parsed.data.message,
            context: safeContext,
            conversationId: parsed.data.conversationId,
            onStatus: (label) => send("status", { label }),
          });
          // Stream text in natural word chunks (no fake progress percentages)
          const words = result.message.text.split(/(\s+)/);
          for (let i = 0; i < words.length; i += 3) {
            if (req.signal.aborted) break;
            send("delta", { text: words.slice(i, i + 3).join("") });
          }
          send("complete", {
            conversationId: result.conversation.id,
            conversationTitle: result.conversation.title,
            message: result.message,
          });
        } catch (err) {
          send("error", {
            message:
              err instanceof Error && err.message.length < 160
                ? err.message
                : "Strata Assistant couldn't finish this request. Try searching your workspace or asking again.",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
