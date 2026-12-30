import { mailReady } from "@/lib/delivery";
import { NextResponse } from "next/server";
import { getMongoDb, isMongoConfigured } from "@strata/db";

export const runtime = "nodejs";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { ready: false, database: "not_configured" },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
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
        mailReady() &&
        process.env.AUTH_SECRET.length >= 32 &&
        process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") &&
        process.env.STRATA_ENABLE_DEV_IDENTITIES === "false" &&
        process.env.STRATA_ENV_MODE === "private_dev" &&
        process.env.STRATA_REQUIRE_VERIFICATION === "true" &&
        process.env.NEXTAUTH_URL === process.env.NEXT_PUBLIC_APP_URL &&
        !process.env.STRATA_TEST_ISOLATED &&
        process.env.STRATA_EMAIL_MODE !== "preview",
      );
    return NextResponse.json(
      { ready, mode: "mongodb" },
      { status: ready ? 200 : 503, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        ready: false,
        mode: "mongodb",
        error: "connection_failed",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
