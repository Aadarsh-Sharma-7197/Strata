import { allow, limited } from "@/lib/usage";
import { accountMail } from "@/lib/mail-outbox";
import { mailReady, preview } from "@/lib/delivery";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createPasswordResetRequest } from "@strata/db";

export const runtime = "nodejs";

const ForgotBody = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(req: Request) {
  const parsed = ForgotBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Please enter a valid email address." } },
      { status: 422 },
    );
  }

  if (!preview() && !mailReady())
    return NextResponse.json(
      { message: "Email delivery is unavailable. Contact your workspace administrator." },
      { status: 503 },
    );
  if (!(await allow("reset-" + parsed.data.email.toLowerCase(), 4))) return limited();
  const { token } = await createPasswordResetRequest(parsed.data.email);
  const path = token ? "/reset-password?token=" + encodeURIComponent(token) : null;
  const devPreviewUrl = preview() ? path : null;
  if (path && !devPreviewUrl) await accountMail("reset", parsed.data.email, path);
  return NextResponse.json({
    ok: true,
    message: "If an account exists for that email, a reset link has been prepared.",
    devPreviewUrl,
  });
}
