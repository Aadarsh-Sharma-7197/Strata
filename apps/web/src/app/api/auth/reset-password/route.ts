import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeAuthToken, resetUserPassword } from "@strata/db";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const ResetBody = z.object({
  token: z.string().min(10),
  password: z.string().min(8, "Use at least 8 characters for your new password.").max(256),
});

export async function POST(req: Request) {
  try {
    const parsed = ResetBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid password reset request.",
          },
        },
        { status: 422 },
      );
    }

    const userId = await consumeAuthToken(parsed.data.token, "reset_password");
    await resetUserPassword(userId, parsed.data.password);
    return NextResponse.json({
      ok: true,
      message: "Password updated. All previous sessions were signed out.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
