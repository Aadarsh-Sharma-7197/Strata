import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const ApproveBody = z.object({
  revision: z.number().int().positive(),
  digest: z.string().min(1),
  idempotencyKey: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; proposalId: string }> },
) {
  try {
    const { workspaceId, proposalId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = ApproveBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid approval payload." } },
        { status: 422 },
      );
    }
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const receipt = store.approveProposal(ctx, proposalId, parsed.data);
    return NextResponse.json({ receipt });
  } catch (err) {
    return jsonError(err);
  }
}
