import { z } from "zod";

/* ============================================================
 * Execution Modes & Environment Configuration
 * ============================================================ */
export const EnvModeSchema = z.enum(["local_dev", "public_demo", "private_dev"]);
export type EnvMode = z.infer<typeof EnvModeSchema>;

export const AiModeSchema = z.enum(["disabled", "manual", "fixture", "gemini_free"]);
export type AiMode = z.infer<typeof AiModeSchema>;

export const LayerIdSchema = z.enum(["brief", "evidence", "work", "impact", "decision"]);
export type LayerId = z.infer<typeof LayerIdSchema>;

/* ============================================================
 * Roles & Authorization
 * ============================================================ */
export const WorkspaceRoleSchema = z.enum(["owner", "admin", "member"]);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const ProjectRoleSchema = z.enum(["lead", "contributor", "viewer"]);
export type ProjectRole = z.infer<typeof ProjectRoleSchema>;

export const ActorTypeSchema = z.enum(["user", "agent", "worker", "system"]);
export type ActorType = z.infer<typeof ActorTypeSchema>;

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  initials: z.string().max(3),
  avatarColor: z.string(),
  timezone: z.string().default("America/New_York"),
});
export type User = z.infer<typeof UserSchema>;

export const WorkspaceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  timezone: z.string(),
  workweek: z.array(z.number().int().min(0).max(6)),
  isDemo: z.boolean().default(false),
  permissionEpoch: z.number().int().nonnegative().default(1),
  createdAt: z.string(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

export const MembershipSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  role: WorkspaceRoleSchema,
  status: z.enum(["active", "revoked"]),
  permissionEpoch: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type Membership = z.infer<typeof MembershipSchema>;

export const ProjectMemberSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  userId: z.string(),
  role: ProjectRoleSchema,
  grantedAt: z.string(),
});
export type ProjectMember = z.infer<typeof ProjectMemberSchema>;

/* ============================================================
 * Calendar, Projects, Tasks & Dependencies
 * ============================================================ */
export const LocalDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
export type LocalDate = z.infer<typeof LocalDateSchema>;

export const WorkCalendarSchema = z.object({
  timezone: z.string(),
  workdays: z.array(z.number().int().min(0).max(6)), // 0=Sun..6=Sat
  holidays: z.array(LocalDateSchema).default([]),
  version: z.number().int().positive().default(1),
});
export type WorkCalendar = z.infer<typeof WorkCalendarSchema>;

export const TaskStatusSchema = z.enum(["planned", "in_progress", "in_review", "done", "cancelled"]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const DependencyTypeSchema = z.enum(["finish_to_start", "related"]);
export type DependencyType = z.infer<typeof DependencyTypeSchema>;

export const ProjectSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  key: z.string(),
  name: z.string(),
  description: z.string().default(""),
  visibility: z.enum(["workspace", "private"]),
  leadId: z.string(),
  calendar: WorkCalendarSchema,
  targetReleaseDate: LocalDateSchema,
  baselineVersion: z.number().int().nonnegative().default(0),
  graphVersion: z.number().int().nonnegative().default(1),
  pinned: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.number().int().positive().default(1),
});
export type Project = z.infer<typeof ProjectSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  taskKey: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().default(""),
  ownerId: z.string().nullable(),
  watchers: z.array(z.string()).default([]),
  status: TaskStatusSchema,
  isMilestone: z.boolean().default(false),
  durationDays: z.number().int().nonnegative().nullable(), // null = missing estimate
  plannedStart: LocalDateSchema.nullable(),
  committedFinish: LocalDateSchema.nullable(),
  actualFinish: LocalDateSchema.nullable(),
  remainingDays: z.number().int().nonnegative().nullable().default(null),
  blockedReason: z.string().nullable().default(null),
  acceptanceCriteria: z.array(z.string()).default([]),
  isReleaseGate: z.boolean().default(false),
  baselineProtected: z.boolean().default(false),
  version: z.number().int().positive().default(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Task = z.infer<typeof TaskSchema>;

export const DependencyEdgeSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  predecessorId: z.string(),
  successorId: z.string(),
  type: DependencyTypeSchema,
  createdBy: z.string(),
  createdAt: z.string(),
});
export type DependencyEdge = z.infer<typeof DependencyEdgeSchema>;

/* ============================================================
 * Signals, Scenarios & Forecasts
 * ============================================================ */
export const SignalIntentSchema = z.enum([
  "delay_report",
  "correction",
  "estimate_update",
  "hypothetical",
  "question",
  "negation",
  "ambiguous",
  "irrelevant",
]);
export type SignalIntent = z.infer<typeof SignalIntentSchema>;

export const SignalSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  taskId: z.string().nullable(),
  threadId: z.string().nullable(),
  messageId: z.string().nullable(),
  authorId: z.string(),
  quote: z.string(),
  intent: SignalIntentSchema,
  reportedFinishDate: LocalDateSchema.nullable(),
  status: z.enum(["active", "retracted", "superseded", "resolved", "clarification_needed"]),
  asOfTimestamp: z.string(),
  sourceRevision: z.number().int().positive().default(1),
  confidence: z.enum(["high", "medium", "low"]),
  reason: z.string().default(""),
  createdAt: z.string(),
});
export type Signal = z.infer<typeof SignalSchema>;

export const ForecastTaskRowSchema = z.object({
  taskId: z.string(),
  taskKey: z.string(),
  title: z.string(),
  ownerId: z.string().nullable(),
  isMilestone: z.boolean(),
  committedStart: LocalDateSchema.nullable(),
  committedFinish: LocalDateSchema.nullable(),
  forecastStart: LocalDateSchema.nullable(),
  forecastFinish: LocalDateSchema.nullable(),
  workingDaysDelta: z.number().int().nullable(),
  affected: z.boolean(),
  onCriticalPath: z.boolean(),
  statusLabel: z.enum(["unchanged", "shifted", "at_risk", "no_buffer", "unknown", "completed"]),
  reason: z.string(),
});
export type ForecastTaskRow = z.infer<typeof ForecastTaskRowSchema>;

export const ForecastResultSchema = z.object({
  projectId: z.string(),
  graphVersion: z.number().int(),
  calendarVersion: z.number().int(),
  baselineVersion: z.number().int(),
  asOfDate: LocalDateSchema,
  isHypothetical: z.boolean(),
  targetReleaseDate: LocalDateSchema,
  committedReleaseFinish: LocalDateSchema.nullable(),
  earliestReleaseFinish: LocalDateSchema.nullable(),
  baselineBufferDays: z.number().int(),
  bufferConsumedDays: z.number().int(),
  remainingBufferDays: z.number().int(),
  releaseSlipDays: z.number().int(),
  primaryTaskDelayDays: z.number().int(),
  riskState: z.enum(["on_track", "no_buffer", "at_risk", "unknown"]),
  headline: z.string(),
  supportingText: z.string(),
  rows: z.array(ForecastTaskRowSchema),
  limitingPaths: z.array(z.array(z.string())),
  unchangedTaskIds: z.array(z.string()),
  unknownTaskIds: z.array(z.string()),
  proposedChanges: z.array(
    z.object({
      taskId: z.string(),
      taskKey: z.string(),
      title: z.string(),
      ownerId: z.string().nullable(),
      field: z.enum(["committedFinish"]),
      oldValue: LocalDateSchema.nullable(),
      newValue: LocalDateSchema,
      reason: z.string(),
    }),
  ),
  computedAt: z.string(),
});
export type ForecastResult = z.infer<typeof ForecastResultSchema>;

/* ============================================================
 * Proposals, Approvals & Receipts
 * ============================================================ */
export const ProposalStatusSchema = z.enum([
  "draft",
  "awaiting_review",
  "approved",
  "executing",
  "applied",
  "rejected",
  "superseded",
  "expired",
  "failed",
  "reconciliation_required",
]);
export type ProposalStatus = z.infer<typeof ProposalStatusSchema>;

export const ProposalItemSchema = z.object({
  id: z.string(),
  kind: z.enum([
    "update_task_date",
    "update_task_owner",
    "create_task",
    "reuse_task",
    "add_dependency",
    "accept_decision",
    "post_update",
  ]),
  targetId: z.string().nullable(),
  taskKey: z.string().nullable(),
  label: z.string(),
  ownerId: z.string().nullable(),
  field: z.string(),
  oldValue: z.string().nullable(),
  newValue: z.string(),
  reason: z.string(),
  expectedVersion: z.number().int().positive().nullable(),
});
export type ProposalItem = z.infer<typeof ProposalItemSchema>;

export const ProposalSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  title: z.string(),
  summary: z.string(),
  signalId: z.string().nullable(),
  sourceQuote: z.string().nullable(),
  status: ProposalStatusSchema,
  revision: z.number().int().positive().default(1),
  digest: z.string(),
  items: z.array(ProposalItemSchema),
  unchangedLabels: z.array(z.string()).default([]),
  requestedBy: z.string(),
  actorType: ActorTypeSchema,
  intendedAudience: z.enum(["project", "workspace"]),
  graphVersion: z.number().int().nonnegative(),
  calendarVersion: z.number().int().positive(),
  permissionEpoch: z.number().int().nonnegative(),
  expiresAt: z.string(),
  approvedBy: z.string().nullable().default(null),
  approvedAt: z.string().nullable().default(null),
  rejectedReason: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Proposal = z.infer<typeof ProposalSchema>;

export const ExecutionReceiptSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  proposalId: z.string(),
  proposalRevision: z.number().int().positive(),
  digest: z.string(),
  idempotencyKey: z.string(),
  requestedBy: z.string(),
  approvedBy: z.string(),
  appliedAt: z.string(),
  affectedTaskIds: z.array(z.string()),
  changes: z.array(
    z.object({
      taskId: z.string(),
      taskKey: z.string(),
      field: z.string(),
      oldValue: z.string().nullable(),
      newValue: z.string(),
      newVersion: z.number().int().positive(),
    }),
  ),
  sourceMessageId: z.string().nullable(),
  operationId: z.string(),
});
export type ExecutionReceipt = z.infer<typeof ExecutionReceiptSchema>;

/* ============================================================
 * Threads, Messages & Reactions
 * ============================================================ */
export const ThreadSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  taskId: z.string().nullable(),
  title: z.string(),
  visibility: z.enum(["project", "private"]),
  createdAt: z.string(),
});
export type Thread = z.infer<typeof ThreadSchema>;

export const MessageReactionSchema = z.object({
  emoji: z.literal("heart"),
  userIds: z.array(z.string()),
});

export const MessageSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  threadId: z.string(),
  clientMessageId: z.string(),
  authorId: z.string(),
  text: z.string().min(1).max(4000),
  taskRefs: z.array(z.string()).default([]),
  mentions: z.array(z.string()).default([]),
  reactions: z.array(MessageReactionSchema).default([]),
  revision: z.number().int().positive().default(1),
  cursor: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Message = z.infer<typeof MessageSchema>;

/* ============================================================
 * Docs, Decisions & Meetings
 * ============================================================ */
export const DocRecordSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  title: z.string(),
  kind: z.enum(["brief", "note", "decision", "runbook"]),
  visibility: z.enum(["workspace", "private"]),
  content: z.string(),
  authorId: z.string(),
  linkedTaskIds: z.array(z.string()).default([]),
  version: z.number().int().positive().default(1),
  supersededById: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DocRecord = z.infer<typeof DocRecordSchema>;

export const DecisionRecordSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  title: z.string(),
  outcome: z.string(),
  decidedBy: z.string(),
  decidedAt: z.string(),
  evidenceRefs: z.array(z.string()).default([]),
  proposalId: z.string().nullable().default(null),
  receiptId: z.string().nullable().default(null),
  supersededById: z.string().nullable().default(null),
  visibility: z.enum(["workspace", "private"]).default("workspace"),
});
export type DecisionRecord = z.infer<typeof DecisionRecordSchema>;

export const MeetingSegmentSchema = z.object({
  id: z.string(),
  speaker: z.string(),
  timestamp: z.string().nullable(), // null for plain text imports — never fabricate
  text: z.string(),
});

export const MeetingActionCandidateSchema = z.object({
  id: z.string(),
  text: z.string(),
  evidenceSegmentId: z.string(),
  proposedOwnerId: z.string().nullable(),
  proposedDueDate: LocalDateSchema.nullable(),
  existingTaskId: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
  status: z.enum(["pending", "accepted", "rejected", "reused"]),
  acceptedTaskId: z.string().nullable().default(null),
});

export const MeetingRecordSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  title: z.string(),
  date: LocalDateSchema,
  visibility: z.enum(["private", "project"]),
  consentConfirmed: z.boolean(),
  consentNote: z.string(),
  sourceKind: z.enum(["transcript_paste", "timestamped_import", "audio_pending"]),
  segments: z.array(MeetingSegmentSchema),
  extractedDecisions: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      segmentId: z.string(),
      confirmed: z.boolean(),
    }),
  ),
  actionCandidates: z.array(MeetingActionCandidateSchema),
  openQuestions: z.array(z.string()).default([]),
  sourceRevision: z.number().int().positive().default(1),
  createdBy: z.string(),
  createdAt: z.string(),
});
export type MeetingRecord = z.infer<typeof MeetingRecordSchema>;

/* ============================================================
 * Inbox, Notifications, Audit & Outbox
 * ============================================================ */
export const NotificationItemSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  recipientId: z.string(),
  projectId: z.string().nullable(),
  kind: z.enum(["risk", "mention", "approval", "deadline", "update"]),
  title: z.string(),
  summary: z.string(),
  href: z.string(),
  state: z.enum(["unread", "read", "snoozed", "resolved", "superseded"]),
  dedupKey: z.string(),
  createdAt: z.string(),
});
export type NotificationItem = z.infer<typeof NotificationItemSchema>;

export const NotificationPreferenceSchema = z.object({
  userId: z.string(),
  workspaceId: z.string(),
  timezone: z.string().default("America/New_York"),
  quietHoursStart: z.string().default("21:00"),
  quietHoursEnd: z.string().default("08:00"),
  enableRiskAlerts: z.boolean().default(true),
  enableDeadlineReminders: z.boolean().default(true),
  enableMentions: z.boolean().default(true),
  enableWeeklyDigest: z.boolean().default(false),
  updatedAt: z.string(),
});
export type NotificationPreference = z.infer<typeof NotificationPreferenceSchema>;

export const AuditEventSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().nullable(),
  actorType: ActorTypeSchema,
  actorId: z.string(),
  approverId: z.string().nullable().default(null),
  operation: z.string(),
  resourceType: z.string(),
  resourceId: z.string(),
  outcome: z.enum(["applied", "denied", "failed", "rejected", "replayed"]),
  beforeRef: z.string().nullable().default(null),
  afterRef: z.string().nullable().default(null),
  summary: z.string(),
  traceId: z.string(),
  createdAt: z.string(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const OutboxEventSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  type: z.enum([
    "task.created",
    "task.updated",
    "dependency.changed",
    "message.created",
    "signal.revised",
    "forecast.ready",
    "proposal.created",
    "proposal.superseded",
    "plan.committed",
    "doc.updated",
    "meeting.updated",
    "member.revoked",
  ]),
  resourceId: z.string(),
  aggregateVersion: z.number().int().nonnegative(),
  cursor: z.number().int().nonnegative(),
  payload: z.record(z.unknown()),
  status: z.enum(["pending", "dispatched", "failed", "quarantined"]),
  attempts: z.number().int().nonnegative().default(0),
  traceId: z.string(),
  createdAt: z.string(),
  dispatchedAt: z.string().nullable().default(null),
});
export type OutboxEvent = z.infer<typeof OutboxEventSchema>;

/* ============================================================
 * Integrations & Usage
 * ============================================================ */
export const IntegrationRecordSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  provider: z.enum(["github", "google_calendar", "email_import"]),
  name: z.string(),
  status: z.enum(["connected_sample", "connected_live", "disconnected", "error"]),
  scopes: z.array(z.string()),
  lastSyncAt: z.string().nullable(),
  lastError: z.string().nullable().default(null),
  importedCount: z.number().int().nonnegative().default(0),
});
export type IntegrationRecord = z.infer<typeof IntegrationRecordSchema>;

export const QuotaStateSchema = z.object({
  aiMode: AiModeSchema,
  dailyGlobalLimit: z.number().int().positive(),
  dailyGlobalUsed: z.number().int().nonnegative(),
  dailyUserLimit: z.number().int().positive(),
  dailyUserUsed: z.number().int().nonnegative(),
  embeddingDailyLimit: z.number().int().positive(),
  embeddingDailyUsed: z.number().int().nonnegative(),
  storageBytesUsed: z.number().int().nonnegative(),
  storageBytesLimit: z.number().int().positive(),
  providerQuotaKnown: z.boolean().default(false),
});
export type QuotaState = z.infer<typeof QuotaStateSchema>;

/* ============================================================
 * API Error Contract
 * ============================================================ */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.enum([
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "NOT_FOUND",
      "CONFLICT",
      "VALIDATION_ERROR",
      "RATE_LIMITED",
      "INTERNAL_ERROR",
    ]),
    message: z.string(),
    traceId: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export interface AppErrorOptions {
  status: number;
  code: ApiError["error"]["code"];
  message: string;
  details?: unknown;
}

export class StrataError extends Error {
  readonly status: number;
  readonly code: ApiError["error"]["code"];
  readonly details?: unknown;

  constructor(opts: AppErrorOptions) {
    super(opts.message);
    this.name = "StrataError";
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details;
  }
}

export function getEnvMode(): EnvMode {
  const raw = process.env.STRATA_ENV_MODE || "local_dev";
  const parsed = EnvModeSchema.safeParse(raw);
  return parsed.success ? parsed.data : "local_dev";
}

export function getAiMode(): AiMode {
  const envMode = getEnvMode();
  if (envMode === "public_demo") return "fixture";
  const raw = process.env.STRATA_AI_MODE || "fixture";
  const parsed = AiModeSchema.safeParse(raw);
  if (!parsed.success) return "fixture";
  if (parsed.data === "gemini_free" && !process.env.GEMINI_API_KEY) {
    return "fixture";
  }
  return parsed.data;
}
