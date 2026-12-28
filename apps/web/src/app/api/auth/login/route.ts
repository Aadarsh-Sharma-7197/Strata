import { allow, limited } from "@/lib/usage";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateUser, createSession, listUserWorkspaces, safeRedirectPath } from "@strata/db";
import { REAL_SESSION_COOKIE, setSessionCookieOptions } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const LoginBody = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password.").max(256),
  next: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = LoginBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid login details.",
          },
        },
        { status: 422 },
      );
    }

    if (!(await allow("login-" + parsed.data.email.toLowerCase(), 15))) return limited();
    const user = await authenticateUser(parsed.data.email, parsed.data.password);
    const { rawToken, expiresAt } = await createSession(user.id, req.headers.get("user-agent"));
    const workspaces = await listUserWorkspaces(user.id);

    const defaultDest =
      user.onboardingStep >= 6 && workspaces.length > 0
        ? `/app/w/${user.preferredWorkspaceId && workspaces.some((w) => w.id === user.preferredWorkspaceId) ? user.preferredWorkspaceId : workspaces[0]!.id}`
        : "/onboarding";

    const nextUrl = safeRedirectPath(parsed.data.next, defaultDest);

    const res = NextResponse.json({ user, workspaces, nextUrl });
    res.cookies.set(REAL_SESSION_COOKIE, rawToken, setSessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
