import { Suspense } from "react";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { root } from "@/lib/revisions";
import { getMongoDb } from "@strata/db";
import { LoadBoard } from "@/components/load-board";
import { notFound, redirect } from "next/navigation";
import { listUserWorkspaces } from "@strata/db";
import { pageUser } from "@/lib/real-auth";
import { access, readData } from "@/lib/board-server";
import { PersonalWorkspaceClient } from "@/components/personal-workspace-client";
export default async function Workspace({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params,
    user = await pageUser();
  if (!user) redirect("/signin");
  const context = await access(workspaceId, user.id).catch(() => null);
  if (!context) notFound();
  return (
    <Suspense key={workspaceId} fallback={<WorkspaceLoading />}>
      <Board user={user} context={context} workspaceId={workspaceId} />
    </Suspense>
  );
}

async function Board({ user, context, workspaceId }: {
  user: NonNullable<Awaited<ReturnType<typeof pageUser>>>;
  context: Awaited<ReturnType<typeof access>>;
  workspaceId: string;
}) {
  const [all, stored] = await Promise.all([
    listUserWorkspaces(user.id),
    root(await getMongoDb(), workspaceId),
  ]);
  const props = {
    initialTime: Date.now(),
    me: { name: user.name, id: user.id },
    workspace: context.workspace,
    all,
    team: context.members,
    ai: !!(
      process.env.STRATA_ENV_MODE !== "public_demo" &&
      process.env.GEMINI_API_KEY &&
      process.env.GEMINI_MODEL &&
      process.env.STRATA_AI_MODE === "gemini_free"
    ),
    push: !!process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true",
  };
  if (stored && "revision" in stored)
    return <LoadBoard key={stored.revision} {...props} pointer={stored} />;
  return (
    <PersonalWorkspaceClient
      key={workspaceId}
      {...props}
      initial={stored ?? (await readData(workspaceId, user.id))}
    />
  );
}
