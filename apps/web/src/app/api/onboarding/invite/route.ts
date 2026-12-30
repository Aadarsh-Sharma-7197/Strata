import { enqueue } from "@/lib/mail-outbox";
import { allow, limited } from "@/lib/usage";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createWorkspaceInvitation } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const InviteBody = z.object({
  sendEmail: z.boolean().default(false),
  workspaceId: z.string().min(1),
  email: z.string().trim().email("Enter a valid teammate email."),
  role: z.enum(["admin", "member"]).default("member"),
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
    const parsed = InviteBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid invitation.",
          },
        },
        { status: 422 },
      );
    }
    if (parsed.data.sendEmail && !(await allow("invite-email-" + user.id, 12, 3600000)))
      return limited();
    const invite = await createWorkspaceInvitation({
      workspaceId: parsed.data.workspaceId,
      createdBy: user.id,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    const emailed =
      parsed.data.sendEmail &&
      (await enqueue(
        {
          kind: "invite",
          to: parsed.data.email,
          path: "/invite/" + encodeURIComponent(invite.rawToken),
          workspaceId: parsed.data.workspaceId,
        },
        invite.inviteId,
      ));
    return NextResponse.json(
      {
        emailed,
        inviteId: invite.inviteId,
        inviteUrl: `${base}/invite/${encodeURIComponent(invite.rawToken)}`,
        expiresAt: invite.expiresAt,
      },
      { status: 201 },
    );
  } catch (err) {
    return jsonError(err);
  }
}
