import { cookies } from "next/headers";
import { getSessionUser, type PublicAuthUser } from "@strata/db";

export const REAL_SESSION_COOKIE = "strata_session";

export async function getSessionAccount(): Promise<PublicAuthUser | null> {
  try {
    const jar = await cookies();
    const raw = jar.get(REAL_SESSION_COOKIE)?.value;
    if (!raw) return null;
    return await getSessionUser(raw);
  } catch {
    return null;
  }
}

export function setSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure:
      !!process.env.VERCEL ||
      process.env.STRATA_ENV_MODE === "private_dev" ||
      (process.env.NODE_ENV === "production" &&
        !/^http:\/\/localhost(?::\d+)?$/.test(process.env.NEXT_PUBLIC_APP_URL || "")),
    path: "/",
    expires: expiresAt,
  };
}

export function needsConfirmation(user: PublicAuthUser | null) {
  return (
    !!user &&
    !user.emailVerified &&
    (!!process.env.VERCEL ||
      process.env.STRATA_REQUIRE_VERIFICATION === "true" ||
      process.env.STRATA_ENV_MODE === "private_dev")
  );
}
export async function getAuthenticatedUser() {
  const user = await getSessionAccount();
  return needsConfirmation(user) ? null : user;
}
export async function pageUser() {
  const user = await getSessionAccount();
  if (needsConfirmation(user)) {
    const { redirect } = await import("next/navigation");
    redirect("/confirm");
  }
  return user;
}
