import { StrataError, type Membership, type Project, type ProjectMember, type ProjectRole, type WorkspaceRole } from "@strata/contracts";

export interface AuthContext {
  userId: string;
  workspaceId: string;
  workspaceRole: WorkspaceRole;
  membershipEpoch: number;
  projectMemberships: ProjectMember[];
}

export type PermissionAction =
  | "workspace:manage"
  | "workspace:audit_metadata"
  | "project:read"
  | "project:manage_members"
  | "task:create"
  | "task:edit"
  | "task:edit_commitment"
  | "dependency:edit"
  | "message:post"
  | "proposal:create"
  | "proposal:approve"
  | "proposal:reject"
  | "doc:read"
  | "doc:write"
  | "meeting:read"
  | "meeting:write"
  | "integration:manage";

export function assertAuthenticated(userId: string | null | undefined): string {
  if (!userId) {
    throw new StrataError({
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    });
  }
  return userId;
}

export function resolveActiveMembership(
  memberships: Membership[],
  workspaceId: string,
  userId: string,
): Membership {
  const active = memberships.find(
    (m) => m.workspaceId === workspaceId && m.userId === userId && m.status === "active",
  );
  if (!active) {
    // Non-disclosing 404 when user lacks tenant membership
    throw new StrataError({
      status: 404,
      code: "NOT_FOUND",
      message: "Workspace not found.",
    });
  }
  return active;
}

export function getProjectRole(ctx: AuthContext, project: Project): ProjectRole | null {
  if (project.workspaceId !== ctx.workspaceId) return null;
  const pm = ctx.projectMemberships.find(
    (m) => m.workspaceId === ctx.workspaceId && m.projectId === project.id && m.userId === ctx.userId,
  );
  if (pm) return pm.role;
  // Owner/Admin role alone NEVER grants private project content silently!
  if (project.visibility === "private") return null;
  if (ctx.workspaceRole === "owner" || ctx.workspaceRole === "admin") {
    return "viewer";
  }
  return null;
}

export function canAccessProject(ctx: AuthContext, project: Project): boolean {
  return getProjectRole(ctx, project) !== null;
}

export function assertProjectVisible(ctx: AuthContext, project: Project | null | undefined): Project {
  if (!project || !canAccessProject(ctx, project)) {
    throw new StrataError({
      status: 404,
      code: "NOT_FOUND",
      message: "Resource not found.",
    });
  }
  return project;
}

export function hasProjectPermission(
  ctx: AuthContext,
  project: Project,
  action: PermissionAction,
): boolean {
  if (action === "workspace:manage" || action === "integration:manage") {
    return ctx.workspaceRole === "owner" || ctx.workspaceRole === "admin";
  }
  if (action === "workspace:audit_metadata") {
    return ctx.workspaceRole === "owner" || ctx.workspaceRole === "admin" || getProjectRole(ctx, project) === "lead";
  }

  const role = getProjectRole(ctx, project);
  if (!role) return false;

  switch (action) {
    case "project:read":
    case "doc:read":
    case "meeting:read":
      return true;
    case "project:manage_members":
    case "task:edit_commitment":
    case "proposal:approve":
    case "proposal:reject":
      return role === "lead";
    case "task:create":
    case "task:edit":
    case "dependency:edit":
    case "message:post":
    case "proposal:create":
    case "doc:write":
    case "meeting:write":
      return role === "lead" || role === "contributor";
    default:
      return false;
  }
}

export function assertPermission(
  ctx: AuthContext,
  project: Project,
  action: PermissionAction,
): void {
  assertProjectVisible(ctx, project);
  if (!hasProjectPermission(ctx, project, action)) {
    throw new StrataError({
      status: 403,
      code: "FORBIDDEN",
      message: `Action '${action}' requires higher permission on this project.`,
    });
  }
}

export function assertWorkspaceAdmin(ctx: AuthContext): void {
  if (ctx.workspaceRole !== "owner" && ctx.workspaceRole !== "admin") {
    throw new StrataError({
      status: 403,
      code: "FORBIDDEN",
      message: "Workspace administrator permission required.",
    });
  }
}
