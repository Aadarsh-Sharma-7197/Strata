import { NextResponse } from "next/server";
import { getMongoDb, isMongoConfigured } from "@strata/db";

export const runtime = "nodejs";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { ready: false, demo: true, mode: "local_test_data", database: "not_configured" },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    const hosted = process.env.VERCEL || process.env.STRATA_ENV_MODE === "private_dev";
    const ready =
      !hosted ||
      Boolean(
        process.env.AUTH_SECRET &&
        process.env.EMAIL_FROM &&
        process.env.RESEND_API_KEY &&
        process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") &&
        process.env.STRATA_ENABLE_DEV_IDENTITIES !== "true",
      );
    return NextResponse.json(
      { ready, mode: "mongodb" },
      { status: ready ? 200 : 503, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ready: false,
        mode: "mongodb",
        error: err instanceof Error ? err.name : "connection_failed",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
