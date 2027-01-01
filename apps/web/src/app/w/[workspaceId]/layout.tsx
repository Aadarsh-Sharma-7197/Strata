import { notFound, redirect } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId, getCurrentUserSync } from "@/lib/auth";
import { WorkspaceShell } from "@/components/workspace-shell";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect("/signin");
  }

  const store = getStore();
  let ctx;
  let workspace;
  try {
    ctx = store.getAuthContext(workspaceId, userId);
    workspace = store.getWorkspace(ctx);
  } catch {
    notFound();
  }

  const user = getCurrentUserSync(userId);
  const unreadCount = store.listNotifications(ctx).filter((n) => n.state === "unread").length;
  const roleLabel =
    ctx.projectMemberships.some((pm) => pm.role === "lead")
      ? "Project Lead"
      : ctx.workspaceRole === "owner"
        ? "Owner"
        : ctx.projectMemberships.some((pm) => pm.role === "contributor")
          ? "Contributor"
          : "Viewer";

  return (
    <WorkspaceShell projects={store.listProjects(ctx).map(p=>({id:p.id,name:p.name}))}
      workspaceId={workspaceId}
      workspaceName={workspace.name}
      userName={user?.name ?? userId}
      userInitials={user?.initials ?? "??"}
      userColor={user?.avatarColor ?? "#09100E"}
      userRoleLabel={roleLabel}
      unreadCount={unreadCount}
    >
      {children}
    </WorkspaceShell>
  );
}
