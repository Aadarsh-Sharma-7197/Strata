import { NextResponse } from "next/server";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

/**
 * Mints a short-lived, capability-scoped Ably token after checking workspace membership.
 * Never exposes ABLY_API_KEY to browser clients.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);

    const apiKey = process.env.ABLY_API_KEY;
    if (!apiKey || !apiKey.includes(":")) {
      return NextResponse.json({
        available: false,
        mode: "presence_unavailable",
        message: "ABLY_API_KEY not configured — using manual refresh mode.",
      });
    }

    const keyName = apiKey.split(":")[0]!;
    const capability: Record<string, string[]> = {
      [`workspace:${ctx.workspaceId}:activity`]: ["subscribe"],
      [`workspace:${ctx.workspaceId}:presence`]: ["subscribe", "presence"],
      [`user:${ctx.userId}:notifications`]: ["subscribe"],
    };
    for (const proj of store.listProjects(ctx)) {
      capability[`workspace:${ctx.workspaceId}:project:${proj.id}`] = ["subscribe", "publish", "presence"];
    }

    const authHeader = Buffer.from(apiKey).toString("base64");
    const res = await fetch(`https://rest.ably.io/keys/${keyName}/requestToken`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        keyName,
        clientId: ctx.userId,
        ttl: 60 * 60 * 1000, // 1 hour
        timestamp: Date.now(),
        capability: JSON.stringify(capability),
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { available: false, mode: "presence_unavailable", status: res.status },
        { status: 502 },
      );
    }

    const tokenDetails = await res.json();
    return NextResponse.json(
      { available: true, mode: "ably", token: tokenDetails },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    return jsonError(err);
  }
}
