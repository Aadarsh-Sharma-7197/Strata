import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const CreateTaskBody = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  ownerId: z.string().nullable().optional(),
  durationDays: z.number().int().nonnegative().nullable().optional(),
  committedFinish: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  idempotencyKey: z.string().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string; projectId: string }> },
) {
  try {
    const { workspaceId, projectId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const tasks = store.listTasks(ctx, projectId);
    const dependencies = store.listDependencies(ctx, projectId);
    return NextResponse.json({ tasks, dependencies });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; projectId: string }> },
) {
  try {
    const { workspaceId, projectId } = await context.params;
    const userId = await getCurrentUserId(req);
    const body = CreateTaskBody.safeParse(await req.json());
    if (!body.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid task payload.", details: body.error.flatten() } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const task = store.createTask(ctx, projectId, body.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
