import { z } from "zod";

export const AssistantRouteTypeSchema = z.enum([
  "home",
  "inbox",
  "projects",
  "project",
  "task",
  "work",
  "timeline",
  "plan",
  "discussion",
  "decisions",
  "activity",
  "impact",
  "document",
  "documents",
  "meeting",
  "meetings",
  "health",
  "settings",
  "approval",
]);
export type AssistantRouteType = z.infer<typeof AssistantRouteTypeSchema>;

export const AssistantContextSchema = z.object({
  workspaceId: z.string().min(1).max(120),
  routeType: AssistantRouteTypeSchema.default("home"),
  projectId: z.string().max(120).optional(),
  taskId: z.string().max(120).optional(),
  docId: z.string().max(120).optional(),
  meetingId: z.string().max(120).optional(),
  signalId: z.string().max(120).optional(),
  proposalId: z.string().max(120).optional(),
  includeContext: z.boolean().default(true),
  timezone: z.string().max(80).optional(),
});
export type AssistantContext = z.infer<typeof AssistantContextSchema>;

export const AssistantTaskItemSchema = z.object({
  id: z.string(),
  taskKey: z.string(),
  title: z.string(),
  projectName: z.string(),
  ownerName: z.string(),
  statusLabel: z.string(),
  deadlineLabel: z.string(),
  isBlocked: z.boolean().default(false),
  blockedNote: z.string().optional(),
  dependentsCount: z.number().int().nonnegative().default(0),
  isOverdue: z.boolean().default(false),
  href: z.string(),
});
export type AssistantTaskItem = z.infer<typeof AssistantTaskItemSchema>;

export const AssistantSourceRefSchema = z.object({
  kind: z.enum(["task", "project", "document", "meeting", "decision", "message", "schedule"]),
  title: z.string(),
  detail: z.string().optional(),
  href: z.string(),
});
export type AssistantSourceRef = z.infer<typeof AssistantSourceRefSchema>;

export const AssistantActionPreviewSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create_task"),
    actionId: z.string(),
    projectId: z.string(),
    projectName: z.string(),
    title: z.string().min(1).max(200),
    description: z.string().max(1000).default(""),
    ownerId: z.string().nullable().default(null),
    ownerName: z.string().default("Unassigned"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
    durationDays: z.number().int().nonnegative().nullable().default(2),
    canExecute: z.boolean(),
    permissionNote: z.string().optional(),
    availableOwners: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
    status: z.enum(["pending", "executed", "cancelled"]).default("pending"),
    resultHref: z.string().optional(),
    resultNote: z.string().optional(),
  }),
  z.object({
    kind: z.literal("update_task_deadline"),
    actionId: z.string(),
    taskId: z.string(),
    taskKey: z.string(),
    taskTitle: z.string(),
    projectId: z.string(),
    projectName: z.string(),
    expectedVersion: z.number().int().positive(),
    currentDeadline: z.string().nullable(),
    proposedDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    affectedDownstream: z.array(z.string()).default([]),
    requiresLeadReview: z.boolean().default(false),
    reviewHref: z.string().optional(),
    canExecute: z.boolean(),
    permissionNote: z.string().optional(),
    status: z.enum(["pending", "executed", "cancelled"]).default("pending"),
    resultHref: z.string().optional(),
    resultNote: z.string().optional(),
  }),
  z.object({
    kind: z.literal("update_task_status"),
    actionId: z.string(),
    taskId: z.string(),
    taskKey: z.string(),
    taskTitle: z.string(),
    projectId: z.string(),
    projectName: z.string(),
    expectedVersion: z.number().int().positive(),
    currentStatus: z.string(),
    proposedStatus: z.enum(["planned", "in_progress", "in_review", "done", "cancelled"]),
    canExecute: z.boolean(),
    permissionNote: z.string().optional(),
    status: z.enum(["pending", "executed", "cancelled"]).default("pending"),
    resultHref: z.string().optional(),
    resultNote: z.string().optional(),
  }),
  z.object({
    kind: z.literal("create_tasks_from_meeting"),
    actionId: z.string(),
    projectId: z.string(),
    projectName: z.string(),
    meetingTitle: z.string(),
    items: z.array(
      z.object({
        id: z.string(),
        title: z.string().min(1).max(200),
        ownerId: z.string().nullable().default(null),
        ownerName: z.string().default("Unassigned"),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
        selected: z.boolean().default(true),
      }),
    ),
    availableOwners: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
    canExecute: z.boolean(),
    permissionNote: z.string().optional(),
    status: z.enum(["pending", "executed", "cancelled"]).default("pending"),
    resultHref: z.string().optional(),
    resultNote: z.string().optional(),
  }),
]);
export type AssistantActionPreview = z.infer<typeof AssistantActionPreviewSchema>;

export const AssistantBlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string(),
    tone: z.enum(["default", "note", "warning"]).default("default"),
  }),
  z.object({
    type: z.literal("task_cards"),
    heading: z.string().optional(),
    tasks: z.array(AssistantTaskItemSchema),
  }),
  z.object({
    type: z.literal("project_card"),
    name: z.string(),
    statusLabel: z.string(),
    statusTone: z.enum(["work", "risk", "neutral"]),
    completedCount: z.number().int().nonnegative(),
    totalCount: z.number().int().nonnegative(),
    originalDeadline: z.string(),
    expectedDeadline: z.string(),
    cushionUsed: z.string(),
    openRisks: z.number().int().nonnegative(),
    href: z.string(),
  }),
  z.object({
    type: z.literal("document_preview"),
    title: z.string(),
    kindLabel: z.string(),
    versionLabel: z.string(),
    excerpt: z.string(),
    href: z.string(),
  }),
  z.object({
    type: z.literal("meeting_preview"),
    title: z.string(),
    dateLabel: z.string(),
    decisions: z.array(z.string()),
    actions: z.array(z.string()),
    openQuestions: z.array(z.string()).default([]),
    href: z.string(),
  }),
  z.object({
    type: z.literal("activity_summary"),
    windowLabel: z.string(),
    groups: z.array(
      z.object({
        label: z.string(),
        items: z.array(
          z.object({
            who: z.string(),
            summary: z.string(),
            when: z.string(),
            href: z.string().optional(),
          }),
        ),
      }),
    ),
  }),
  z.object({
    type: z.literal("dependency_preview"),
    focalTitle: z.string(),
    focalKey: z.string(),
    upstream: z.array(z.object({ taskKey: z.string(), title: z.string(), status: z.string(), href: z.string() })),
    downstream: z.array(z.object({ taskKey: z.string(), title: z.string(), status: z.string(), href: z.string() })),
    note: z.string().optional(),
  }),
  z.object({
    type: z.literal("risk_card"),
    headline: z.string(),
    detail: z.string(),
    distinction: z.string(),
    cushionLabel: z.string(),
    affectedCount: z.number().int().nonnegative(),
    reviewHref: z.string(),
    reviewLabel: z.string(),
  }),
  z.object({
    type: z.literal("source_refs"),
    items: z.array(AssistantSourceRefSchema),
  }),
  z.object({
    type: z.literal("action_preview"),
    action: AssistantActionPreviewSchema,
  }),
  z.object({
    type: z.literal("navigation_action"),
    label: z.string(),
    description: z.string().optional(),
    href: z.string(),
  }),
  z.object({
    type: z.literal("clarification"),
    prompt: z.string(),
    options: z.array(
      z.object({
        label: z.string(),
        followUp: z.string(),
      }),
    ),
  }),
  z.object({
    type: z.literal("guidance"),
    feature: z.string(),
    explanation: z.string(),
    steps: z.array(z.string()).default([]),
    actionLabel: z.string().optional(),
    actionHref: z.string().optional(),
  }),
]);
export type AssistantBlock = z.infer<typeof AssistantBlockSchema>;

export const AssistantMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  text: z.string(),
  blocks: z.array(AssistantBlockSchema).default([]),
  followUps: z.array(z.string()).default([]),
  modeLabel: z.enum(["live_ai", "workspace_logic", "fallback"]).optional(),
  createdAt: z.string(),
});
export type AssistantMessage = z.infer<typeof AssistantMessageSchema>;

export const AssistantConversationSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  title: z.string(),
  messages: z.array(AssistantMessageSchema),
  lastTaskIds: z.array(z.string()).default([]),
  lastProjectId: z.string().nullable().default(null),
  updatedAt: z.string(),
  createdAt: z.string(),
});
export type AssistantConversation = z.infer<typeof AssistantConversationSchema>;

export const AssistantActionExecuteSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create_task"),
    actionId: z.string().min(1),
    projectId: z.string().min(1),
    title: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
    ownerId: z.string().nullable().optional(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    durationDays: z.number().int().nonnegative().nullable().optional(),
  }),
  z.object({
    kind: z.literal("update_task_deadline"),
    actionId: z.string().min(1),
    taskId: z.string().min(1),
    expectedVersion: z.number().int().positive(),
    proposedDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    kind: z.literal("update_task_status"),
    actionId: z.string().min(1),
    taskId: z.string().min(1),
    expectedVersion: z.number().int().positive(),
    proposedStatus: z.enum(["planned", "in_progress", "in_review", "done", "cancelled"]),
  }),
  z.object({
    kind: z.literal("create_tasks_from_meeting"),
    actionId: z.string().min(1),
    projectId: z.string().min(1),
    items: z
      .array(
        z.object({
          title: z.string().min(1).max(200),
          ownerId: z.string().nullable().optional(),
          dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        }),
      )
      .min(1)
      .max(20),
  }),
]);
export type AssistantActionExecute = z.infer<typeof AssistantActionExecuteSchema>;
