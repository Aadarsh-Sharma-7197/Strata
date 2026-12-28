import { NextResponse } from "next/server";
import { getAiMode } from "@strata/contracts";
import { quotaLedger } from "@strata/ai";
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
    const quota = quotaLedger.getSnapshot(ctx.userId);
    return NextResponse.json({
      aiMode: getAiMode(),
      ...quota,
      storageBytesUsed: 184_320,
      storageBytesLimit: 524_288_000, // 0.5 GB Atlas M0
      providerQuotaKnown: false,
    });
  } catch (err) {
    return jsonError(err);
  }
}
