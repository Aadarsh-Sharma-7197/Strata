import { getAuthenticatedUser, REAL_SESSION_COOKIE } from "@/lib/real-auth";
import { getMongoDb, hashToken } from "@strata/db";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
export async function POST(req: Request) {
  const respond = (message: string, status: number) => NextResponse.json({ message }, { status });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("origin") !== process.env.NEXT_PUBLIC_APP_URL
  )
    return respond("Use the original Strata site.", 403);
  const user = await getAuthenticatedUser(),
    cookie = (await cookies()).get(REAL_SESSION_COOKIE)?.value;
  if (!user || !cookie) return respond("Sign in again.", 401);
  const body = await req.json().catch(() => null);
  if (
    body?.confirm !== "DELETE MY ACCOUNT" ||
    typeof body.email !== "string" ||
    body.email.trim().toLowerCase() !== user.email.toLowerCase()
  )
    return respond("Check your email and confirmation phrase.", 422);
  const db = await getMongoDb();
  if (
    !(await db
      .collection("sessions")
      .findOne({
        tokenHash: hashToken(cookie),
        userId: user.id,
        createdAt: { $gte: new Date(Date.now() - 600000) },
      }))
  )
    return respond("Sign out and sign in again within ten minutes of deletion.", 403);
  const owned = await db
    .collection("workspaces")
    .find({ ownerId: user.id }, { projection: { id: 1 } })
    .toArray();
  const ids = owned.map((w) => w.id);
  if (
    await db
      .collection("workspace_members")
      .findOne({ workspaceId: { $in: ids }, userId: { $ne: user.id }, status: "active" })
  )
    return respond(
      "You own a shared workspace. Resolve ownership with your team before deleting your account.",
      409,
    );
  // Revoke outstanding invites before checking membership again. Shared data must never be erased here.
  await db.collection("workspace_invitations").deleteMany({ workspaceId: { $in: ids } });
  if (
    await db
      .collection("workspace_members")
      .findOne({ workspaceId: { $in: ids }, userId: { $ne: user.id }, status: "active" })
  )
    return respond("Workspace membership changed. Review your team.", 409);
  await db
    .collection("account_events")
    .insertOne({ actor: user.id, event: "Account deletion requested", at: new Date() });
  await db
    .collection("workspaces")
    .updateMany({ ownerId: user.id }, { $set: { weeklyAI: false, archivedAt: new Date() } });
  await db.collection("workspace_members").deleteMany({ userId: user.id });
  await db.collection("auth_tokens").deleteMany({ userId: user.id });
  await db.collection("users").deleteOne({ id: user.id });
  await db.collection("sessions").deleteMany({ userId: user.id });
  const result = respond("Account deleted.", 200);
  result.cookies.delete(REAL_SESSION_COOKIE);
  return result;
}
