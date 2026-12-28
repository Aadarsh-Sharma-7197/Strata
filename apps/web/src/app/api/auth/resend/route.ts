import { getSessionAccount } from "@/lib/real-auth";
import { createAuthToken } from "@strata/db";
import { allow, limited } from "@/lib/usage";
import { deliver, preview } from "@/lib/delivery";
export async function POST() {
  const u = await getSessionAccount();
  if (!u || u.emailVerified) return Response.json({}, { status: 403 });
  if (!(await allow("verify-" + u.id, 3))) return limited();
  const path =
    "/verify-email?token=" + encodeURIComponent(await createAuthToken(u.id, "verify_email", 1440));
  if (preview()) return Response.json({ path });
  const sent = await deliver(u.email, path, "Verify your Strata email");
  return Response.json({ sent }, { status: sent ? 200 : 503 });
}
