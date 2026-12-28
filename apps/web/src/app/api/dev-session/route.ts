import { NextResponse } from "next/server";
import { getEnvMode } from "@strata/contracts";
import { FIXTURE_USERS } from "@strata/fixtures";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (
    process.env.VERCEL ||
    getEnvMode() !== "local_dev" ||
    process.env.STRATA_ENABLE_DEV_IDENTITIES === "false"
  ) {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "Dev identity switching is disabled outside local_dev.",
        },
      },
      { status: 403 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as { userId?: string | null };
  if (body.userId === null) {
    const res = NextResponse.json({ ok: true, userId: null });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }
  const user = FIXTURE_USERS.find((u) => u.id === body.userId);
  if (!user) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Unknown dev user." } },
      { status: 422 },
    );
  }
  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(SESSION_COOKIE_NAME, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return res;
}
