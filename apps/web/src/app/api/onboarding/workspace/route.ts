import { NextResponse } from "next/server";
import { z } from "zod";
import { createRealWorkspace, updateUserProfile } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const WorkspaceBody = z.object({
  name: z.string().trim().min(2, "Enter a workspace name.").max(80),
  slug: z.string().trim().max(50).optional(),
  timezone: z.string().max(64).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    const parsed = WorkspaceBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid workspace.",
          },
        },
        { status: 422 },
      );
    }
    const workspace = await createRealWorkspace({
      ownerId: user.id,
      name: parsed.data.name,
      slug: parsed.data.slug,
      timezone: parsed.data.timezone ?? user.timezone,
    });
    await updateUserProfile(user.id, { onboardingStep: 3 });
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
