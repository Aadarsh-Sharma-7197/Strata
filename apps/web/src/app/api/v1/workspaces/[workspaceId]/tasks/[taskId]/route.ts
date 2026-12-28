import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const UpdateTaskBody = z.object({
  expectedVersion: z.number().int().positive(),
  patch: z.object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().optional(),
    ownerId: z.string().nullable().optional(),
    status: z.enum(["planned", "in_progress", "in_review", "done", "cancelled"]).optional(),
    durationDays: z.number().int().nonnegative().nullable().optional(),
    committedFinish: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    blockedReason: z.string().nullable().optional(),
    actualFinish: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  }),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string; taskId: string }> },
) {
  try {
    const { workspaceId, taskId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const task = store.getTask(ctx, taskId);
    return NextResponse.json({ task });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ workspaceId: string; taskId: string }> },
) {
  try {
    const { workspaceId, taskId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = UpdateTaskBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid update payload.", details: parsed.error.flatten() } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const task = store.updateTask(ctx, taskId, parsed.data.expectedVersion, parsed.data.patch);
    return NextResponse.json({ task });
  } catch (err) {
    return jsonError(err);
  }
}
