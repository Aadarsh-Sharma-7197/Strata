import { redisConfigured } from "@/lib/presence";
import { mailReady } from "@/lib/delivery";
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
        presence: redisConfigured() ? "redis_configured" : "mongodb",
        transport:
          process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true" ? "websocket" : "polling",
        realtime:
          process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true"
            ? "ably_configured"
            : "polling",
        workflows:
          process.env.INNGEST_SIGNING_KEY && process.env.INNGEST_EVENT_KEY
            ? "inngest_configured"
            : "disabled",
        search:
          process.env.STRATA_VECTOR === "true" &&
          process.env.GEMINI_EMBEDDING_MODEL &&
          aiMode === "gemini_free"
            ? "vector_configured"
            : "concept_and_text",
        ai:
          aiMode === "gemini_free" && process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL
            ? "gemini_configured"
            : "workspace_rules",
        auth: isMongoConfigured() && mailReady() ? "email_configured" : "unconfigured",
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
