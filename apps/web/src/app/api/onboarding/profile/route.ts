import { NextResponse } from "next/server";
import { z } from "zod";
import { updateUserProfile } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const ProfileBody = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  professionalRole: z.string().max(60).nullable().optional(),
  timezone: z
    .string()
    .max(64)
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    })
    .optional(),
  onboardingStep: z.number().int().min(1).max(6).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    const parsed = ProfileBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid profile fields." } },
        { status: 422 },
      );
    }
    const updated = await updateUserProfile(user.id, parsed.data);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return jsonError(err);
  }
}
