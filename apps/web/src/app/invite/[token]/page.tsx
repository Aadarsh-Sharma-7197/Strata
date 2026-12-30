import {
  getMongoDb,
  hashToken,
  type WorkspaceInviteDoc,
  normalizeEmail,
  updateUserProfile,
} from "@strata/db";
import { pageUser } from "@/lib/real-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PublicHeader } from "@/components/public-header";

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await pageUser();
  const db = await getMongoDb();
  const query = {
    tokenHash: hashToken(token),
    revoked: { $exists: false },
    $or: [{ acceptedAt: null }, ...(user ? [{ acceptedBy: user.id, completedAt: null }] : [])],
    expiresAt: { $gt: new Date() },
  };
  const invite = await db.collection<WorkspaceInviteDoc>("workspace_invitations").findOne(query);
  const path = "/invite/" + encodeURIComponent(token);
  const resume = "?next=" + encodeURIComponent(path);
  async function accept() {
    "use server";
    const me = await pageUser();
    if (!me) redirect("/signin" + resume);
    const store = await getMongoDb();
    const inv = await store
      .collection<WorkspaceInviteDoc>("workspace_invitations")
      .findOneAndUpdate(
        {
          tokenHash: hashToken(token),
          revoked: { $exists: false },
          email: normalizeEmail(me.email),
          $or: [{ acceptedAt: null }, { acceptedBy: me.id, completedAt: null }],
          expiresAt: { $gt: new Date() },
        },
        { $set: { acceptedAt: new Date(), acceptedBy: me.id } },
        { returnDocument: "after" },
      );
    if (!inv) redirect(path);
    await store
      .collection("workspace_members")
      .updateOne(
        { userId: me.id, workspaceId: inv.workspaceId },
        { $setOnInsert: { role: inv.role, joinedAt: new Date(), status: "active" } },
        { upsert: true },
      );
    await store.collection("workspace_members").updateOne(
      {
        userId: me.id,
        workspaceId: inv.workspaceId,
        status: "removed",
        "events.at": { $not: { $gte: inv.createdAt } },
      },
      { $set: { status: "active", role: inv.role, joinedAt: new Date() } },
    );
    await store
      .collection("workspace_invitations")
      .updateOne(
        { id: inv.id, workspaceId: inv.workspaceId, acceptedBy: me.id },
        { $set: { completedAt: new Date() } },
      );
    await updateUserProfile(me.id, { onboardingStep: 6 });
    await store
      .collection("users")
      .updateOne({ id: me.id }, { $set: { preferredWorkspaceId: inv.workspaceId } });
    redirect("/app/w/" + inv.workspaceId);
  }
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-xl py-24 px-6 space-y-6">
        <h1 className="text-4xl tracking-tight">Join a workspace</h1>
        {!invite ? (
          <p>
            This invitation has expired or was already used. Ask the owner for a fresh link.{" "}
            <Link href="/app" className="underline">
              My workspace
            </Link>
          </p>
        ) : !user ? (
          <p>
            Use the email address your teammate invited.{" "}
            <Link className="underline" href={"/signup" + resume}>
              Create account
            </Link>{" "}
            or{" "}
            <Link className="underline" href={"/signin" + resume}>
              sign in
            </Link>
            .
          </p>
        ) : normalizeEmail(user.email) !== invite.email ? (
          <p>
            Switch accounts to the invited email.{" "}
            <Link href={"/signin" + resume} className="underline">
              Sign in
            </Link>
          </p>
        ) : (
          <form action={accept}>
            <p>You’ll join as a {invite.role} with access to shared projects and conversations.</p>
            <button className="mt-6 p-4 bg-ink text-white">Accept invitation</button>
          </form>
        )}
      </main>
    </>
  );
}
