import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const AddDepBody = z.object({
  predecessorId: z.string().min(1),
  successorId: z.string().min(1),
  type: z.enum(["finish_to_start", "related"]).default("finish_to_start"),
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
    const dependencies = store.listDependencies(ctx, projectId);
    return NextResponse.json({ dependencies });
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
    const parsed = AddDepBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid dependency payload." } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const dependency = store.addDependency(
      ctx,
      projectId,
      parsed.data.predecessorId,
      parsed.data.successorId,
      parsed.data.type,
    );
    return NextResponse.json({ dependency }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
