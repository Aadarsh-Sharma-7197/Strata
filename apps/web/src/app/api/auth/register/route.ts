import { needsConfirmation } from "@/lib/real-auth";
import { allow, limited } from "@/lib/usage";
import { accountMail } from "@/lib/mail-outbox";
import { mailReady, preview } from "@/lib/delivery";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, ensureAuthIndexes, registerUser } from "@strata/db";
import { REAL_SESSION_COOKIE, setSessionCookieOptions } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const RegisterBody = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(100),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(256),
  timezone: z.string().max(64).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = RegisterBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid registration details.",
          },
        },
        { status: 422 },
      );
    }

    if (!(await allow("register-" + parsed.data.email.toLowerCase(), 6))) return limited();
    if (
      (process.env.VERCEL ||
        process.env.STRATA_ENV_MODE === "private_dev" ||
        process.env.STRATA_REQUIRE_VERIFICATION === "true") &&
      !preview() &&
      !mailReady()
    )
      return NextResponse.json(
        { error: { message: "Registration requires email delivery. Contact your administrator." } },
        { status: 503 },
      );
    await ensureAuthIndexes();
    const { user, verificationToken } = await registerUser(parsed.data);
    const { rawToken, expiresAt } = await createSession(user.id, req.headers.get("user-agent"));

    const path = "/verify-email?token=" + encodeURIComponent(verificationToken);
    const devPreviewUrl = preview() ? path : null;
    const sent = devPreviewUrl ? false : await accountMail("verify", user.email, path);
    const nextUrl = !needsConfirmation(user)
      ? "/onboarding"
      : sent || devPreviewUrl
        ? "/confirm"
        : "/confirm?delivery=failed";
    const res = NextResponse.json({ user, nextUrl, devPreviewUrl }, { status: 201 });
    res.cookies.set(REAL_SESSION_COOKIE, rawToken, setSessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
