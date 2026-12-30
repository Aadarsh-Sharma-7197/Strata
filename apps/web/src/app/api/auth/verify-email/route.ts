import { welcome } from "@/lib/mail-outbox";
import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeAuthToken, markEmailVerified } from "@strata/db";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const VerifyBody = z.object({
  token: z.string().min(10),
});

export async function POST(req: Request) {
  try {
    const parsed = VerifyBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Missing verification token." } },
        { status: 422 },
      );
    }
    const userId = await consumeAuthToken(parsed.data.token, "verify_email");
    await markEmailVerified(userId);
    await welcome(userId);
    return NextResponse.json({ ok: true, message: "Email address verified." });
  } catch (err) {
    return jsonError(err);
  }
}
