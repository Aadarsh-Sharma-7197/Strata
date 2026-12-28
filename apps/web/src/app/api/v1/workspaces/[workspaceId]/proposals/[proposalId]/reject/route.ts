import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const RejectBody = z.object({
  reason: z.string().max(500).default("Rejected by lead"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string; proposalId: string }> },
) {
  try {
    const { workspaceId, proposalId } = await context.params;
    const userId = await getCurrentUserId(req);
    const parsed = RejectBody.safeParse(await req.json().catch(() => ({})));
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);
    const proposal = store.rejectProposal(ctx, proposalId, parsed.success ? parsed.data.reason : "Rejected by lead");
    return NextResponse.json({ proposal });
  } catch (err) {
    return jsonError(err);
  }
}
