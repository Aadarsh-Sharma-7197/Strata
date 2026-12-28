import { NextResponse } from "next/server";
import { getAiMode, getEnvMode } from "@strata/contracts";
import { isMongoConfigured } from "@strata/db";

export const runtime = "nodejs";

export async function GET() {
  const envMode = getEnvMode();
  const aiMode = getAiMode();
  return NextResponse.json(
    {
      status: "ok",
      service: "strata",
      envMode,
      aiMode,
      adapters: {
        database: isMongoConfigured() ? "mongodb_configured" : "unconfigured",
        realtime:
          process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true"
            ? "ably_configured"
            : "polling",
        workflows:
          process.env.INNGEST_SIGNING_KEY && process.env.INNGEST_EVENT_KEY
            ? "inngest_configured"
            : "disabled",
        search: "concept_and_text",
        ai:
          aiMode === "gemini_free" && process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL
            ? "gemini_configured"
            : "workspace_rules",
        auth: isMongoConfigured() ? "email_configured" : "unconfigured",
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
