import crypto from "node:crypto";
import { StrataError } from "@strata/contracts";
import { getMongoDb } from "./mongo";

export interface AuthUserDoc {
  id: string;
  email: string;
  normalizedEmail: string;
  name: string;
  initials: string;
  avatarColor: string;
  passwordHash: string | null;
  professionalRole: string | null;
  timezone: string;
  emailVerified: boolean;
  onboardingStep: number; // 1..5, 6 = completed
  preferredWorkspaceId: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export type PublicAuthUser = Omit<AuthUserDoc, "passwordHash">;

export interface UserWorkspaceSummary {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  role: "owner" | "admin" | "member";
  createdAt: string;
}

export interface UserProjectDoc {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  targetDate: string | null;
  status: "active" | "archived";
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserTaskDoc {
  id: string;
  workspaceId: string;
  projectId: string;
  taskKey: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  createdBy: string;
  dueDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkspaceInviteDoc {
  id: string;
  workspaceId: string;
  email: string;
  role: "admin" | "member";
  tokenHash: string;
  createdBy: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedBy: string | null;
  createdAt: Date;
}

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "auth",
  "demo",
  "docs",
  "how-it-works",
  "invite",
  "onboarding",
  "privacy",
  "settings",
  "signin",
  "signup",
  "w",
  "app",
]);

const AVATAR_COLORS = ["#421471", "#2453D6", "#009569", "#BC8210", "#7DA025", "#09100E"];

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.startsWith("scrypt:")) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const salt = parts[1]!;
  const expectedHex = parts[2]!;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function makeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "U";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[words.length - 1]![0] ?? ""}`.toUpperCase();
}

export function slugifyWorkspaceName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  if (!slug || RESERVED_SLUGS.has(slug)) {
    return `${slug || "workspace"}-${crypto.randomBytes(2).toString("hex")}`;
  }
  return slug;
}

export function toPublicUser(doc: AuthUserDoc): PublicAuthUser {
  const { passwordHash: _pw, ...rest } = doc;
  Reflect.deleteProperty(rest, "_id");
  Reflect.deleteProperty(rest, "identity");
  return rest;
}

export function safeRedirectPath(raw: string | null | undefined, fallback: string): string {
  if (!raw || typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("://")) return fallback;
  return raw;
}

/* ============================================================
 * Users & Authentication
 * ============================================================ */
export async function ensureAuthIndexes(): Promise<void> {
  const db = await getMongoDb();
  await Promise.all([
    db.collection("users").createIndex({ normalizedEmail: 1 }, { unique: true }),
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("auth_tokens").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("auth_tokens").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("workspaces").createIndex({ slug: 1 }, { unique: true }),
    db.collection("workspaces").createIndex({ id: 1 }, { unique: true }),
    db.collection("workspace_members").createIndex({ workspaceId: 1, userId: 1 }, { unique: true }),
    db.collection("workspace_invitations").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("user_projects").createIndex({ workspaceId: 1, createdAt: -1 }),
    db.collection("user_tasks").createIndex({ workspaceId: 1, projectId: 1, createdAt: -1 }),
  ]);
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  timezone?: string;
}): Promise<{ user: PublicAuthUser; verificationToken: string }> {
  const db = await getMongoDb();
  const normalized = normalizeEmail(input.email);
  const existing = await db
    .collection<AuthUserDoc>("users")
    .findOne({ normalizedEmail: normalized });
  if (existing) {
    throw new StrataError({
      status: 409,
      code: "CONFLICT",
      message: "An account with this email already exists.",
    });
  }

  const now = new Date();
  const id = `usr_${crypto.randomBytes(8).toString("hex")}`;
  const doc: AuthUserDoc = {
    id,
    email: input.email.trim(),
    normalizedEmail: normalized,
    name: input.name.trim(),
    initials: makeInitials(input.name),
    avatarColor: AVATAR_COLORS[crypto.randomInt(AVATAR_COLORS.length)] ?? "#2453D6",
    passwordHash: hashPassword(input.password),
    professionalRole: null,
    timezone: input.timezone || "America/New_York",
    emailVerified: false,
    onboardingStep: 1,
    preferredWorkspaceId: null,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  try {
    await db.collection<AuthUserDoc>("users").insertOne(doc);
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: "An account with this email already exists.",
      });
    }
    throw err;
  }

  const verificationToken = await createAuthToken(id, "verify_email", 24 * 60);
  return { user: toPublicUser(doc), verificationToken };
}

export async function authenticateUser(email: string, password: string): Promise<PublicAuthUser> {
  const db = await getMongoDb();
  const normalized = normalizeEmail(email);
  const user = await db.collection<AuthUserDoc>("users").findOne({ normalizedEmail: normalized });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new StrataError({
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Invalid email or password.",
    });
  }
  await db
    .collection<AuthUserDoc>("users")
    .updateOne({ id: user.id }, { $set: { lastLoginAt: new Date(), updatedAt: new Date() } });
  return toPublicUser(user);
}

export async function getUserById(userId: string): Promise<PublicAuthUser | null> {
  const db = await getMongoDb();
  const doc = await db.collection<AuthUserDoc>("users").findOne({ id: userId });
  return doc ? toPublicUser(doc) : null;
}

export async function createSession(
  userId: string,
  userAgent?: string | null,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const db = await getMongoDb();
  const rawToken = generateSecureToken();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
  await db.collection("sessions").insertOne({
    tokenHash: hashToken(rawToken),
    userId,
    userAgent: userAgent ? userAgent.slice(0, 200) : null,
    expiresAt,
    createdAt: new Date(),
  });
  return { rawToken, expiresAt };
}

export async function getSessionUser(
  rawToken: string | undefined | null,
): Promise<PublicAuthUser | null> {
  if (!rawToken) return null;
  const db = await getMongoDb();
  const session = await db.collection<{ userId: string; expiresAt: Date }>("sessions").findOne({
    tokenHash: hashToken(rawToken),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  return getUserById(session.userId);
}

export async function deleteSession(rawToken: string | undefined | null): Promise<void> {
  if (!rawToken) return;
  const db = await getMongoDb();
  await db.collection("sessions").deleteOne({ tokenHash: hashToken(rawToken) });
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  const db = await getMongoDb();
  await db.collection("sessions").deleteMany({ userId });
}

export async function createAuthToken(
  userId: string,
  purpose: "verify_email" | "reset_password",
  ttlMinutes: number,
): Promise<string> {
  const db = await getMongoDb();
  const rawToken = generateSecureToken();
  await db.collection("auth_tokens").insertOne({
    tokenHash: hashToken(rawToken),
    userId,
    purpose,
    expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
    usedAt: null,
    createdAt: new Date(),
  });
  return rawToken;
}

export async function consumeAuthToken(
  rawToken: string,
  purpose: "verify_email" | "reset_password",
): Promise<string> {
  const db = await getMongoDb();
  const res = await db.collection<{ userId: string }>("auth_tokens").findOneAndUpdate(
    {
      tokenHash: hashToken(rawToken),
      purpose,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
  );
  if (!res) {
    throw new StrataError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "This link is invalid, expired, or has already been used.",
    });
  }
  return res.userId;
}

export async function markEmailVerified(userId: string): Promise<void> {
  const db = await getMongoDb();
  await db
    .collection("users")
    .updateOne({ id: userId }, { $set: { emailVerified: true, updatedAt: new Date() } });
}

export async function resetUserPassword(userId: string, newPassword: string): Promise<void> {
  const db = await getMongoDb();
  await db
    .collection("users")
    .updateOne(
      { id: userId },
      { $set: { passwordHash: hashPassword(newPassword), updatedAt: new Date() } },
    );
  await deleteAllUserSessions(userId);
}

export async function createPasswordResetRequest(
  email: string,
): Promise<{ token: string | null; userId: string | null }> {
  const db = await getMongoDb();
  const user = await db
    .collection<AuthUserDoc>("users")
    .findOne({ normalizedEmail: normalizeEmail(email) });
  if (!user) return { token: null, userId: null };
  const token = await createAuthToken(user.id, "reset_password", 30);
  return { token, userId: user.id };
}

/* ============================================================
 * Onboarding & Real Workspaces
 * ============================================================ */
export async function updateUserProfile(
  userId: string,
  patch: {
    name?: string;
    professionalRole?: string | null;
    timezone?: string;
    onboardingStep?: number;
  },
): Promise<PublicAuthUser> {
  const db = await getMongoDb();
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.name !== undefined) {
    update.name = patch.name.trim();
    update.initials = makeInitials(patch.name);
  }
  if (patch.professionalRole !== undefined) update.professionalRole = patch.professionalRole;
  if (patch.timezone !== undefined) update.timezone = patch.timezone;
  if (patch.onboardingStep !== undefined) update.onboardingStep = patch.onboardingStep;

  const updated = await db
    .collection<AuthUserDoc>("users")
    .findOneAndUpdate({ id: userId }, { $set: update }, { returnDocument: "after" });
  if (!updated) {
    throw new StrataError({ status: 404, code: "NOT_FOUND", message: "User not found." });
  }
  return toPublicUser(updated);
}

export async function createRealWorkspace(input: {
  ownerId: string;
  name: string;
  slug?: string;
  timezone?: string;
}): Promise<UserWorkspaceSummary> {
  const db = await getMongoDb();
  try {
    new Intl.DateTimeFormat("en", { timeZone: input.timezone });
  } catch {
    throw new StrataError({
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Choose a valid time zone.",
    });
  }
  const slug = input.slug
    ? slugifyWorkspaceName(input.slug)
    : slugifyWorkspaceName(input.name).slice(0, 40) + "-" + crypto.randomBytes(4).toString("hex");
  const existing = await db.collection("workspaces").findOne({ slug });
  if (existing) {
    throw new StrataError({
      status: 409,
      code: "CONFLICT",
      message: `The workspace URL "${slug}" is already taken.`,
    });
  }

  const now = new Date();
  const id = `ws_${crypto.randomBytes(6).toString("hex")}`;
  const wsDoc = {
    id,
    slug,
    name: input.name.trim(),
    timezone: input.timezone || "America/New_York",
    workweek: [1, 2, 3, 4, 5],
    ownerId: input.ownerId,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("workspaces").insertOne(wsDoc);
  await db.collection("workspace_members").insertOne({
    workspaceId: id,
    userId: input.ownerId,
    role: "owner",
    status: "active",
    joinedAt: now,
  });
  await db
    .collection("users")
    .updateOne({ id: input.ownerId }, { $set: { preferredWorkspaceId: id, updatedAt: now } });

  return {
    id,
    slug,
    name: wsDoc.name,
    timezone: wsDoc.timezone,
    role: "owner",
    createdAt: now.toISOString(),
  };
}

export async function listUserWorkspaces(userId: string): Promise<UserWorkspaceSummary[]> {
  const db = await getMongoDb();
  const memberships = await db
    .collection<{ workspaceId: string; role: "owner" | "admin" | "member" }>("workspace_members")
    .find({ userId, status: "active" })
    .toArray();
  if (memberships.length === 0) return [];
  const roleMap = new Map(memberships.map((m) => [m.workspaceId, m.role]));
  const workspaces = await db
    .collection<{ id: string; slug: string; name: string; timezone: string; createdAt: Date }>(
      "workspaces",
    )
    .find({ id: { $in: memberships.map((m) => m.workspaceId) } })
    .sort({ createdAt: 1 })
    .toArray();
  return workspaces.map((w) => ({
    id: w.id,
    slug: w.slug,
    name: w.name,
    timezone: w.timezone,
    role: roleMap.get(w.id) ?? "member",
    createdAt: w.createdAt.toISOString(),
  }));
}

export async function assertWorkspaceMember(
  workspaceId: string,
  userId: string,
): Promise<{ workspace: UserWorkspaceSummary; role: "owner" | "admin" | "member" }> {
  const db = await getMongoDb();
  const mem = await db
    .collection<{ role: "owner" | "admin" | "member" }>("workspace_members")
    .findOne({ workspaceId, userId, status: "active" });
  if (!mem) {
    throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Workspace not found." });
  }
  const ws = await db
    .collection<{ id: string; slug: string; name: string; timezone: string; createdAt: Date }>(
      "workspaces",
    )
    .findOne({ id: workspaceId });
  if (!ws) {
    throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Workspace not found." });
  }
  return {
    workspace: {
      id: ws.id,
      slug: ws.slug,
      name: ws.name,
      timezone: ws.timezone,
      role: mem.role,
      createdAt: ws.createdAt.toISOString(),
    },
    role: mem.role,
  };
}

export async function createWorkspaceInvitation(input: {
  workspaceId: string;
  createdBy: string;
  email: string;
  role?: "admin" | "member";
}): Promise<{ inviteId: string; rawToken: string; expiresAt: string }> {
  const { role } = await assertWorkspaceMember(input.workspaceId, input.createdBy);
  if (role !== "owner" && (role !== "admin" || input.role === "admin"))
    throw new StrataError({
      status: 403,
      code: "FORBIDDEN",
      message: "Ask a workspace owner to send this invitation.",
    });
  const db = await getMongoDb();
  const rawToken = generateSecureToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const id = `inv_${crypto.randomBytes(6).toString("hex")}`;
  await db.collection<WorkspaceInviteDoc>("workspace_invitations").insertOne({
    id,
    workspaceId: input.workspaceId,
    email: normalizeEmail(input.email),
    role: input.role ?? "member",
    tokenHash: hashToken(rawToken),
    createdBy: input.createdBy,
    expiresAt,
    acceptedAt: null,
    acceptedBy: null,
    createdAt: now,
  });
  return { inviteId: id, rawToken, expiresAt: expiresAt.toISOString() };
}

export async function createUserProject(input: {
  workspaceId: string;
  createdBy: string;
  name: string;
  description?: string;
  targetDate?: string | null;
}): Promise<UserProjectDoc> {
  await assertWorkspaceMember(input.workspaceId, input.createdBy);
  const db = await getMongoDb();
  const now = new Date();
  const doc: UserProjectDoc = {
    id: `prj_${crypto.randomBytes(6).toString("hex")}`,
    workspaceId: input.workspaceId,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    targetDate: input.targetDate ?? null,
    status: "active",
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection<UserProjectDoc>("user_projects").insertOne(doc);
  return doc;
}

export async function listUserProjects(
  workspaceId: string,
  userId: string,
): Promise<UserProjectDoc[]> {
  await assertWorkspaceMember(workspaceId, userId);
  const db = await getMongoDb();
  return db
    .collection<UserProjectDoc>("user_projects")
    .find({ workspaceId, status: "active" })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function createUserTask(input: {
  workspaceId: string;
  projectId: string;
  createdBy: string;
  title: string;
  dueDate?: string | null;
}): Promise<UserTaskDoc> {
  await assertWorkspaceMember(input.workspaceId, input.createdBy);
  const db = await getMongoDb();
  const count = await db
    .collection("user_tasks")
    .countDocuments({ workspaceId: input.workspaceId, projectId: input.projectId });
  const now = new Date();
  const doc: UserTaskDoc = {
    id: `tsk_${crypto.randomBytes(6).toString("hex")}`,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    taskKey: `STR-${count + 1}`,
    title: input.title.trim(),
    status: "todo",
    createdBy: input.createdBy,
    dueDate: input.dueDate ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection<UserTaskDoc>("user_tasks").insertOne(doc);
  return doc;
}

export async function listUserTasks(workspaceId: string, userId: string): Promise<UserTaskDoc[]> {
  await assertWorkspaceMember(workspaceId, userId);
  const db = await getMongoDb();
  return db
    .collection<UserTaskDoc>("user_tasks")
    .find({ workspaceId })
    .sort({ createdAt: -1 })
    .toArray();
}
