import { getSessionAccount } from "@/lib/real-auth";
import { createAuthToken } from "@strata/db";
import { allow, limited } from "@/lib/usage";
import { accountMail } from "@/lib/mail-outbox";
import { preview } from "@/lib/delivery";
export async function POST() {
  const u = await getSessionAccount();
  if (!u || u.emailVerified) return Response.json({}, { status: 403 });
  if (!(await allow("verify-" + u.id, 3))) return limited();
  const path =
    "/verify-email?token=" + encodeURIComponent(await createAuthToken(u.id, "verify_email", 1440));
  if (preview()) return Response.json({ path });
  const sent = await accountMail("verify", u.email, path);
  return Response.json({ sent }, { status: sent ? 200 : 503 });
}
