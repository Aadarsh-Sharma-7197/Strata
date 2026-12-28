import { cookies } from "next/headers";
import { getEnvMode } from "@strata/contracts";
import { FIXTURE_USERS } from "@strata/fixtures";

export const SESSION_COOKIE_NAME = "strata_session_uid";

/**
 * Resolves the current authenticated user ID on the server.
 * - In local_dev mode with STRATA_ENABLE_DEV_IDENTITIES=true, honors the loopback dev cookie
 *   or defaults to Maya Lin (Project Lead) so the workspace is immediately navigable locally.
 * - Hosted modes fail closed until a real session provider is configured.
 */
export async function getCurrentUserId(req?: Request): Promise<string | null> {
  const envMode = getEnvMode();
  if (
    envMode !== "local_dev" ||
    process.env.STRATA_ENABLE_DEV_IDENTITIES === "false" ||
    process.env.VERCEL
  )
    return null;

  // Check explicit header override ONLY in local_dev test suites
  if (envMode === "local_dev" && req) {
    const testUid = req.headers.get("x-strata-dev-user");
    if (testUid && FIXTURE_USERS.some((u) => u.id === testUid)) {
      return testUid;
    }
  }

  try {
    const jar = await cookies();
    const uid = jar.get(SESSION_COOKIE_NAME)?.value;
    if (uid && FIXTURE_USERS.some((u) => u.id === uid)) {
      return uid;
    }
  } catch {
    // cookies() unavailable outside request context
  }

  return "user-lead-maya";
}

export function getCurrentUserSync(userId: string | null) {
  if (!userId) return null;
  return FIXTURE_USERS.find((u) => u.id === userId) ?? null;
}
