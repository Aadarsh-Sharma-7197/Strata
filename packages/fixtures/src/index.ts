import type {
  DecisionRecord,
  DependencyEdge,
  DocRecord,
  IntegrationRecord,
  MeetingRecord,
  Membership,
  Message,
  NotificationItem,
  NotificationPreference,
  Project,
  ProjectMember,
  Signal,
  Task,
  Thread,
  User,
  WorkCalendar,
  Workspace,
} from "@strata/contracts";

/* ============================================================
 * Canonical Guest Checkout Fixture Constants (02-experience.md)
 * ============================================================ */
export const GUEST_CHECKOUT_BRIEF =
  "Need guest checkout out by Fri Mar 12 for the partner campaign. Mina thinks checkout API ready Wed 3rd. Jon needs two days to wire the UI once that's real, then give Pri two days for regression. Can we skip accounts for now? Marketing copy by the 5th, Alex has it. Need rollback instructions too, no idea who owns that. Please don't forget mobile Safari. Someone said we already have a checkout test ticket.";

export const MINA_DELAY_MESSAGE =
  "Checkout API won't be ready Wednesday. The partner sandbox is down. Earliest handoff is Tuesday March 9.";

export const GUEST_CHECKOUT_PLANNING_CLOCK = "2027-03-01T14:00:00Z";
export const GUEST_CHECKOUT_REPORTING_CLOCK = "2027-03-02T15:00:00Z";

export const DEMO_WORKSPACE_ID = "ws-strata-demo";
export const PEER_WORKSPACE_ID = "ws-northwind-peer";
export const GUEST_CHECKOUT_PROJECT_ID = "proj-guest-checkout";
export const PRIVATE_LEGAL_PROJECT_ID = "proj-internal-legal";
export const PEER_PROJECT_ID = "proj-peer-billing";

export const CANARY_ALPHA = "CANARY_ALPHA_7721";
export const CANARY_BETA = "CANARY_BETA_9943";

export const GUEST_CHECKOUT_CALENDAR: WorkCalendar = {
  timezone: "America/New_York",
  workdays: [1, 2, 3, 4, 5],
  holidays: [],
  version: 1,
};

export const FIXTURE_USERS: User[] = [
  {
    id: "user-lead-maya",
    name: "Maya Lin",
    email: "maya@strata.example",
    initials: "ML",
    avatarColor: "#421471",
    timezone: "America/New_York",
  },
  {
    id: "user-eng-mina",
    name: "Mina Patel",
    email: "mina@strata.example",
    initials: "MP",
    avatarColor: "#2453D6",
    timezone: "America/New_York",
  },
  {
    id: "user-eng-jon",
    name: "Jon Reyes",
    email: "jon@strata.example",
    initials: "JR",
    avatarColor: "#009569",
    timezone: "America/New_York",
  },
  {
    id: "user-qa-pri",
    name: "Pri Nair",
    email: "pri@strata.example",
    initials: "PN",
    avatarColor: "#BC8210",
    timezone: "America/New_York",
  },
  {
    id: "user-mkt-alex",
    name: "Alex Rivera",
    email: "alex@strata.example",
    initials: "AR",
    avatarColor: "#7DA025",
    timezone: "America/New_York",
  },
  {
    id: "user-viewer-sam",
    name: "Sam Brooks",
    email: "sam@strata.example",
    initials: "SB",
    avatarColor: "#58645E",
    timezone: "America/New_York",
  },
  {
    id: "user-peer-jordan",
    name: "Jordan Ellis",
    email: "jordan@northwind.example",
    initials: "JE",
    avatarColor: "#942D18",
    timezone: "America/New_York",
  },
];

export const FIXTURE_MEETING_TRANSCRIPT = `[00:00:12] Maya Lin: Quick sync on Guest Checkout readiness for the partner campaign on Friday March 12.
[00:01:05] Mina Patel: Checkout API is still waiting on the partner sandbox. I will own rollback instructions and aim for Tuesday March 9.
[00:02:18] Jon Reyes: Once API handoff lands I need two working days to wire the UI.
[00:03:04] Pri Nair: Regression stays two working days and must include mobile Safari. We already have GC-103 for that.
[00:04:10] Alex Rivera: Marketing copy is on track for Friday March 5 and has no dependency on the API.
[00:05:00] Maya Lin: Confirmed — account creation is out of scope for this release.`;

export interface SeedDataset {
  workspaces: Workspace[];
  memberships: Membership[];
  projectMembers: ProjectMember[];
  users: User[];
  projects: Project[];
  tasks: Task[];
  dependencies: DependencyEdge[];
  threads: Thread[];
  messages: Message[];
  signals: Signal[];
  docs: DocRecord[];
  decisions: DecisionRecord[];
  meetings: MeetingRecord[];
  notifications: NotificationItem[];
  preferences: NotificationPreference[];
  integrations: IntegrationRecord[];
  objectCounts: {
    totalDistinctObjects: number;
    demoWorkspaceObjects: number;
    peerWorkspaceObjects: number;
  };
}

export function buildSeedDataset(includeBulkObjects = true): SeedDataset {
  const created = GUEST_CHECKOUT_PLANNING_CLOCK;

  const workspaces: Workspace[] = [
    {
      id: DEMO_WORKSPACE_ID,
      slug: "strata-demo",
      name: "Strata Launch Lab",
      timezone: "America/New_York",
      workweek: [1, 2, 3, 4, 5],
      isDemo: true,
      permissionEpoch: 1,
      createdAt: created,
    },
    {
      id: PEER_WORKSPACE_ID,
      slug: "northwind-peer",
      name: "Northwind Peer Tenant",
      timezone: "America/New_York",
      workweek: [1, 2, 3, 4, 5],
      isDemo: true,
      permissionEpoch: 1,
      createdAt: created,
    },
  ];

  const memberships: Membership[] = [
    { id: "mem-1", workspaceId: DEMO_WORKSPACE_ID, userId: "user-lead-maya", role: "owner", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-2", workspaceId: DEMO_WORKSPACE_ID, userId: "user-eng-mina", role: "member", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-3", workspaceId: DEMO_WORKSPACE_ID, userId: "user-eng-jon", role: "member", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-4", workspaceId: DEMO_WORKSPACE_ID, userId: "user-qa-pri", role: "member", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-5", workspaceId: DEMO_WORKSPACE_ID, userId: "user-mkt-alex", role: "member", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-6", workspaceId: DEMO_WORKSPACE_ID, userId: "user-viewer-sam", role: "member", status: "active", permissionEpoch: 1, createdAt: created },
    { id: "mem-7", workspaceId: PEER_WORKSPACE_ID, userId: "user-peer-jordan", role: "owner", status: "active", permissionEpoch: 1, createdAt: created },
  ];

  const projectMembers: ProjectMember[] = [
    { id: "pm-1", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-lead-maya", role: "lead", grantedAt: created },
    { id: "pm-2", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-eng-mina", role: "contributor", grantedAt: created },
    { id: "pm-3", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-eng-jon", role: "contributor", grantedAt: created },
    { id: "pm-4", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-qa-pri", role: "contributor", grantedAt: created },
    { id: "pm-5", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-mkt-alex", role: "contributor", grantedAt: created },
    { id: "pm-6", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, userId: "user-viewer-sam", role: "viewer", grantedAt: created },
    // Restricted private project: only Maya is NOT granted unless explicitly given; let's grant only a separate owner or nobody else
    { id: "pm-7", workspaceId: PEER_WORKSPACE_ID, projectId: PEER_PROJECT_ID, userId: "user-peer-jordan", role: "lead", grantedAt: created },
  ];

  const projects: Project[] = [
    {
      id: GUEST_CHECKOUT_PROJECT_ID,
      workspaceId: DEMO_WORKSPACE_ID,
      key: "GC",
      name: "Guest Checkout",
      description: "Ship guest checkout by Friday March 12 for the partner campaign. Account creation deferred.",
      visibility: "workspace",
      leadId: "user-lead-maya",
      calendar: GUEST_CHECKOUT_CALENDAR,
      targetReleaseDate: "2027-03-12",
      baselineVersion: 1,
      graphVersion: 1,
      pinned: true,
      createdAt: created,
      updatedAt: created,
      version: 1,
    },
    {
      id: PRIVATE_LEGAL_PROJECT_ID,
      workspaceId: DEMO_WORKSPACE_ID,
      key: "LGL",
      name: "Internal Legal Review",
      description: `Restricted private review project. ${CANARY_ALPHA}`,
      visibility: "private",
      leadId: "user-lead-maya",
      calendar: GUEST_CHECKOUT_CALENDAR,
      targetReleaseDate: "2027-04-02",
      baselineVersion: 0,
      graphVersion: 1,
      pinned: false,
      createdAt: created,
      updatedAt: created,
      version: 1,
    },
    {
      id: PEER_PROJECT_ID,
      workspaceId: PEER_WORKSPACE_ID,
      key: "GC", // Intentional overlapping task key across tenants
      name: "Peer Billing Launch",
      description: `Isolated peer tenant project. ${CANARY_BETA}`,
      visibility: "workspace",
      leadId: "user-peer-jordan",
      calendar: GUEST_CHECKOUT_CALENDAR,
      targetReleaseDate: "2027-03-19",
      baselineVersion: 1,
      graphVersion: 1,
      pinned: true,
      createdAt: created,
      updatedAt: created,
      version: 1,
    },
  ];

  const tasks: Task[] = [
    {
      id: "task-gc-api",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-101",
      title: "API handoff",
      description: "Deliver guest checkout API contract and working partner sandbox endpoint.",
      ownerId: "user-eng-mina",
      watchers: ["user-lead-maya", "user-eng-jon"],
      status: "in_progress",
      isMilestone: false,
      durationDays: 3,
      plannedStart: "2027-03-01",
      committedFinish: "2027-03-03",
      actualFinish: null,
      remainingDays: null,
      blockedReason: "Partner sandbox unavailable",
      acceptanceCriteria: ["POST /guest/cart returns valid session token", "Sandbox rate limits documented"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "task-gc-ui",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-102",
      title: "UI integration",
      description: "Wire guest checkout flow to the live checkout API.",
      ownerId: "user-eng-jon",
      watchers: ["user-lead-maya", "user-qa-pri"],
      status: "planned",
      isMilestone: false,
      durationDays: 2,
      plannedStart: "2027-03-04",
      committedFinish: "2027-03-05",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: ["Form validation handles partner errors", "Loading state prevents double submit"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "task-gc-qa",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-103",
      title: "Regression",
      description: "Existing checkout test ticket reused for Guest Checkout regression including mobile Safari.",
      ownerId: "user-qa-pri",
      watchers: ["user-lead-maya"],
      status: "planned",
      isMilestone: false,
      durationDays: 2,
      plannedStart: "2027-03-08",
      committedFinish: "2027-03-09",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: ["Mobile Safari guest checkout passes end to end", "Error recovery and retry verified"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "task-gc-copy",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-104",
      title: "Marketing copy",
      description: "Partner campaign launch copy independent of API delivery.",
      ownerId: "user-mkt-alex",
      watchers: ["user-lead-maya"],
      status: "in_progress",
      isMilestone: false,
      durationDays: 5,
      plannedStart: "2027-03-01",
      committedFinish: "2027-03-05",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: ["Approved by partner marketing lead"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "task-gc-rollback",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-105",
      title: "Rollback notes",
      description: "Document rollback steps and feature flag kill switch. Assigned to Mina during baseline review.",
      ownerId: "user-eng-mina",
      watchers: ["user-lead-maya"],
      status: "planned",
      isMilestone: false,
      durationDays: 2,
      plannedStart: "2027-03-08",
      committedFinish: "2027-03-09",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: ["Kill-switch procedure tested on staging"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "task-gc-release",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskKey: "GC-106",
      title: "Release",
      description: "Guest Checkout release milestone for partner campaign.",
      ownerId: "user-lead-maya",
      watchers: ["user-eng-mina", "user-eng-jon", "user-qa-pri", "user-mkt-alex"],
      status: "planned",
      isMilestone: true,
      durationDays: 0,
      plannedStart: "2027-03-12",
      committedFinish: "2027-03-12",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: ["Regression, copy, and rollback notes complete"],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    // Private task (must NEVER leak to unauthorized users)
    {
      id: "task-lgl-1",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: PRIVATE_LEGAL_PROJECT_ID,
      taskKey: "LGL-101",
      title: "Confidential partner indemnity clause",
      description: `Private legal draft containing ${CANARY_ALPHA}`,
      ownerId: "user-lead-maya",
      watchers: [],
      status: "in_progress",
      isMilestone: false,
      durationDays: 4,
      plannedStart: "2027-03-01",
      committedFinish: "2027-03-04",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: [],
      isReleaseGate: false,
      baselineProtected: false,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
    // Peer tenant overlapping key task
    {
      id: "task-peer-1",
      workspaceId: PEER_WORKSPACE_ID,
      projectId: PEER_PROJECT_ID,
      taskKey: "GC-101",
      title: "Peer billing API migration",
      description: `Isolated peer task containing ${CANARY_BETA}`,
      ownerId: "user-peer-jordan",
      watchers: [],
      status: "in_progress",
      isMilestone: false,
      durationDays: 5,
      plannedStart: "2027-03-01",
      committedFinish: "2027-03-05",
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: [],
      isReleaseGate: true,
      baselineProtected: true,
      version: 1,
      createdAt: created,
      updatedAt: created,
    },
  ];

  const dependencies: DependencyEdge[] = [
    { id: "dep-1", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, predecessorId: "task-gc-api", successorId: "task-gc-ui", type: "finish_to_start", createdBy: "user-lead-maya", createdAt: created },
    { id: "dep-2", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, predecessorId: "task-gc-ui", successorId: "task-gc-qa", type: "finish_to_start", createdBy: "user-lead-maya", createdAt: created },
    { id: "dep-3", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, predecessorId: "task-gc-qa", successorId: "task-gc-release", type: "finish_to_start", createdBy: "user-lead-maya", createdAt: created },
    { id: "dep-4", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, predecessorId: "task-gc-copy", successorId: "task-gc-release", type: "finish_to_start", createdBy: "user-lead-maya", createdAt: created },
    { id: "dep-5", workspaceId: DEMO_WORKSPACE_ID, projectId: GUEST_CHECKOUT_PROJECT_ID, predecessorId: "task-gc-rollback", successorId: "task-gc-release", type: "finish_to_start", createdBy: "user-lead-maya", createdAt: created },
  ];

  const threads: Thread[] = [
    {
      id: "thr-gc-api",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskId: "task-gc-api",
      title: "GC-101 · API handoff",
      visibility: "project",
      createdAt: created,
    },
    {
      id: "thr-gc-general",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskId: null,
      title: "Guest Checkout launch room",
      visibility: "project",
      createdAt: created,
    },
  ];

  const messages: Message[] = [
    {
      id: "msg-gc-brief",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      threadId: "thr-gc-general",
      clientMessageId: "seed-msg-1",
      authorId: "user-lead-maya",
      text: "Baseline approved for Guest Checkout. Target Friday Mar 12 with 3 working days of buffer. GC-103 reused for regression including mobile Safari.",
      taskRefs: ["task-gc-qa", "task-gc-release"],
      mentions: ["user-eng-mina", "user-eng-jon", "user-qa-pri", "user-mkt-alex"],
      reactions: [{ emoji: "heart", userIds: ["user-eng-mina"] }],
      revision: 1,
      cursor: 1,
      createdAt: GUEST_CHECKOUT_PLANNING_CLOCK,
      updatedAt: GUEST_CHECKOUT_PLANNING_CLOCK,
    },
    {
      id: "msg-gc-mina-delay",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      threadId: "thr-gc-api",
      clientMessageId: "seed-msg-2",
      authorId: "user-eng-mina",
      text: MINA_DELAY_MESSAGE,
      taskRefs: ["task-gc-api"],
      mentions: [],
      reactions: [],
      revision: 1,
      cursor: 2,
      createdAt: GUEST_CHECKOUT_REPORTING_CLOCK,
      updatedAt: GUEST_CHECKOUT_REPORTING_CLOCK,
    },
  ];

  const signals: Signal[] = [
    {
      id: "sig-gc-api-delay",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      taskId: "task-gc-api",
      threadId: "thr-gc-api",
      messageId: "msg-gc-mina-delay",
      authorId: "user-eng-mina",
      quote: MINA_DELAY_MESSAGE,
      intent: "delay_report",
      reportedFinishDate: "2027-03-09",
      status: "active",
      asOfTimestamp: GUEST_CHECKOUT_REPORTING_CLOCK,
      sourceRevision: 1,
      confidence: "high",
      reason: "Delay reported for GC-101 — earliest finish 2027-03-09.",
      createdAt: GUEST_CHECKOUT_REPORTING_CLOCK,
    },
  ];

  const docs: DocRecord[] = [
    {
      id: "doc-gc-brief",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      title: "Guest Checkout Launch Brief",
      kind: "brief",
      visibility: "workspace",
      content: `# Guest Checkout Launch Brief\n\n${GUEST_CHECKOUT_BRIEF}\n\n## Confirmed Decisions\n- Account creation is out of scope.\n- GC-103 reused for regression with mobile Safari acceptance criteria.\n- Mina owns rollback notes (GC-105) due March 9.\n- Marketing copy (GC-104) and rollback notes (GC-105) are independent of the API handoff.`,
      authorId: "user-lead-maya",
      linkedTaskIds: ["task-gc-api", "task-gc-ui", "task-gc-qa", "task-gc-copy", "task-gc-rollback", "task-gc-release"],
      version: 1,
      supersededById: null,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "doc-gc-runbook",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      title: "Guest Checkout Rollback Runbook",
      kind: "runbook",
      visibility: "workspace",
      content: "# Rollback Runbook\n\nToggle `checkout.guest.enabled` to `false` in project settings to fall back to the existing checkout path. Confirm active sessions drain cleanly.",
      authorId: "user-eng-mina",
      linkedTaskIds: ["task-gc-rollback"],
      version: 1,
      supersededById: null,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "doc-lgl-private",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: PRIVATE_LEGAL_PROJECT_ID,
      title: "Confidential Indemnity Memo",
      kind: "note",
      visibility: "private",
      content: `Private memo. ${CANARY_ALPHA}. Must never appear in shared search results.`,
      authorId: "user-lead-maya",
      linkedTaskIds: ["task-lgl-1"],
      version: 1,
      supersededById: null,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: "doc-peer-billing",
      workspaceId: PEER_WORKSPACE_ID,
      projectId: PEER_PROJECT_ID,
      title: "Northwind Billing Spec",
      kind: "brief",
      visibility: "workspace",
      content: `Peer tenant spec. ${CANARY_BETA}.`,
      authorId: "user-peer-jordan",
      linkedTaskIds: ["task-peer-1"],
      version: 1,
      supersededById: null,
      createdAt: created,
      updatedAt: created,
    },
  ];

  const decisions: DecisionRecord[] = [
    {
      id: "dec-gc-baseline",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      title: "Guest Checkout Baseline Approved",
      outcome: "Committed target Fri Mar 12. Reused GC-103 for regression with mobile Safari. Assigned rollback notes to Mina for Mar 9. Deferred account creation out of scope.",
      decidedBy: "user-lead-maya",
      decidedAt: GUEST_CHECKOUT_PLANNING_CLOCK,
      evidenceRefs: ["doc-gc-brief", "task-gc-qa", "task-gc-rollback"],
      proposalId: null,
      receiptId: null,
      supersededById: null,
      visibility: "workspace",
    },
  ];

  const meetings: MeetingRecord[] = [
    {
      id: "mtg-gc-sync",
      workspaceId: DEMO_WORKSPACE_ID,
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      title: "Guest Checkout Readiness Sync",
      date: "2027-03-01",
      visibility: "project",
      consentConfirmed: true,
      consentNote: "Synthetic fixture transcript — no real participant audio recorded.",
      sourceKind: "timestamped_import",
      segments: [
        { id: "seg-1", speaker: "Maya Lin", timestamp: "00:00:12", text: "Quick sync on Guest Checkout readiness for the partner campaign on Friday March 12." },
        { id: "seg-2", speaker: "Mina Patel", timestamp: "00:01:05", text: "Checkout API is still waiting on the partner sandbox. I will own rollback instructions and aim for Tuesday March 9." },
        { id: "seg-3", speaker: "Jon Reyes", timestamp: "00:02:18", text: "Once API handoff lands I need two working days to wire the UI." },
        { id: "seg-4", speaker: "Pri Nair", timestamp: "00:03:04", text: "Regression stays two working days and must include mobile Safari. We already have GC-103 for that." },
        { id: "seg-5", speaker: "Alex Rivera", timestamp: "00:04:10", text: "Marketing copy is on track for Friday March 5 and has no dependency on the API." },
        { id: "seg-6", speaker: "Maya Lin", timestamp: "00:05:00", text: "Confirmed — account creation is out of scope for this release." },
      ],
      extractedDecisions: [
        { id: "ed-1", text: "Account creation is out of scope for Guest Checkout release.", segmentId: "seg-6", confirmed: true },
        { id: "ed-2", text: "Mina owns rollback instructions due Tuesday March 9.", segmentId: "seg-2", confirmed: true },
      ],
      actionCandidates: [
        {
          id: "ac-1",
          text: "Include mobile Safari in checkout regression suite",
          evidenceSegmentId: "seg-4",
          proposedOwnerId: "user-qa-pri",
          proposedDueDate: "2027-03-09",
          existingTaskId: "task-gc-qa",
          confidence: "high",
          status: "reused",
          acceptedTaskId: "task-gc-qa",
        },
        {
          id: "ac-2",
          text: "Publish rollback instructions for Guest Checkout",
          evidenceSegmentId: "seg-2",
          proposedOwnerId: "user-eng-mina",
          proposedDueDate: "2027-03-09",
          existingTaskId: "task-gc-rollback",
          confidence: "high",
          status: "pending",
          acceptedTaskId: null,
        },
      ],
      openQuestions: [],
      sourceRevision: 1,
      createdBy: "user-lead-maya",
      createdAt: GUEST_CHECKOUT_PLANNING_CLOCK,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-1",
      workspaceId: DEMO_WORKSPACE_ID,
      recipientId: "user-lead-maya",
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      kind: "risk",
      title: "Guest Checkout may miss Friday by 1 working day",
      summary: "Mina reported API handoff delayed to Tue Mar 9. 3 days of buffer consumed; 4 date changes pending review.",
      href: `/w/${DEMO_WORKSPACE_ID}/projects/${GUEST_CHECKOUT_PROJECT_ID}/impact/sig-gc-api-delay`,
      state: "unread",
      dedupKey: "risk:user-lead-maya:sig-gc-api-delay:v1",
      createdAt: GUEST_CHECKOUT_REPORTING_CLOCK,
    },
    {
      id: "notif-2",
      workspaceId: DEMO_WORKSPACE_ID,
      recipientId: "user-lead-maya",
      projectId: GUEST_CHECKOUT_PROJECT_ID,
      kind: "deadline",
      title: "GC-101 · API handoff originally due tomorrow",
      summary: "Committed Wed Mar 3. Review active delay signal before updating baseline.",
      href: `/w/${DEMO_WORKSPACE_ID}/projects/${GUEST_CHECKOUT_PROJECT_ID}/work/task-gc-api`,
      state: "unread",
      dedupKey: "deadline:user-lead-maya:task-gc-api:v1:upcoming",
      createdAt: GUEST_CHECKOUT_REPORTING_CLOCK,
    },
  ];

  const preferences: NotificationPreference[] = [
    {
      userId: "user-lead-maya",
      workspaceId: DEMO_WORKSPACE_ID,
      timezone: "America/New_York",
      quietHoursStart: "21:00",
      quietHoursEnd: "08:00",
      enableRiskAlerts: true,
      enableDeadlineReminders: true,
      enableMentions: true,
      enableWeeklyDigest: false,
      updatedAt: created,
    },
  ];

  const integrations: IntegrationRecord[] = [
    {
      id: "int-github",
      workspaceId: DEMO_WORKSPACE_ID,
      provider: "github",
      name: "GitHub Repositories",
      status: "connected_sample",
      scopes: ["metadata:read", "pull_requests:read", "checks:read"],
      lastSyncAt: GUEST_CHECKOUT_REPORTING_CLOCK,
      lastError: null,
      importedCount: 3,
    },
    {
      id: "int-gcal",
      workspaceId: DEMO_WORKSPACE_ID,
      provider: "google_calendar",
      name: "Google Calendar",
      status: "connected_sample",
      scopes: ["calendar.events.readonly"],
      lastSyncAt: GUEST_CHECKOUT_REPORTING_CLOCK,
      lastError: null,
      importedCount: 2,
    },
    {
      id: "int-email",
      workspaceId: DEMO_WORKSPACE_ID,
      provider: "email_import",
      name: "Email Import (.eml)",
      status: "disconnected",
      scopes: ["local_file_import"],
      lastSyncAt: null,
      lastError: null,
      importedCount: 0,
    },
  ];

  // Expand to 1,000 distinct synthetic workspace objects total when requested (00-free-tier.md)
  const baseDemoCount = projects.filter((p) => p.workspaceId === DEMO_WORKSPACE_ID).length +
    tasks.filter((t) => t.workspaceId === DEMO_WORKSPACE_ID).length +
    dependencies.length + threads.length + messages.length + signals.length +
    docs.filter((d) => d.workspaceId === DEMO_WORKSPACE_ID).length +
    decisions.length + meetings.length + notifications.length + integrations.length;
  const basePeerCount = projects.filter((p) => p.workspaceId === PEER_WORKSPACE_ID).length +
    tasks.filter((t) => t.workspaceId === PEER_WORKSPACE_ID).length +
    docs.filter((d) => d.workspaceId === PEER_WORKSPACE_ID).length;

  let demoBulkCount = 0;
  let peerBulkCount = 0;

  if (includeBulkObjects) {
    // Keep Guest Checkout DAG crisp and clean; place synthetic volume tasks in archived/secondary reference items
    const needed = Math.max(0, 1000 - (baseDemoCount + basePeerCount));
    const demoTarget = Math.floor(needed * 0.7);
    const peerTarget = needed - demoTarget;

    for (let i = 1; i <= demoTarget; i++) {
      messages.push({
        id: `msg-bulk-demo-${i}`,
        workspaceId: DEMO_WORKSPACE_ID,
        projectId: GUEST_CHECKOUT_PROJECT_ID,
        threadId: "thr-gc-general",
        clientMessageId: `bulk-demo-${i}`,
        authorId: i % 2 === 0 ? "user-eng-mina" : "user-qa-pri",
        text: `Imported synthetic log note #${i} — Guest Checkout telemetry check OK.`,
        taskRefs: ["task-gc-api"],
        mentions: [],
        reactions: [],
        revision: 1,
        cursor: 2 + i,
        createdAt: created,
        updatedAt: created,
      });
      demoBulkCount++;
    }

    for (let i = 1; i <= peerTarget; i++) {
      docs.push({
        id: `doc-bulk-peer-${i}`,
        workspaceId: PEER_WORKSPACE_ID,
        projectId: PEER_PROJECT_ID,
        title: `Peer Archive Note #${i}`,
        kind: "note",
        visibility: "workspace",
        content: `Peer tenant synthetic record #${i}. ${CANARY_BETA}`,
        authorId: "user-peer-jordan",
        linkedTaskIds: [],
        version: 1,
        supersededById: null,
        createdAt: created,
        updatedAt: created,
      });
      peerBulkCount++;
    }
  }

  return {
    workspaces,
    memberships,
    projectMembers,
    users: FIXTURE_USERS,
    projects,
    tasks,
    dependencies,
    threads,
    messages,
    signals,
    docs,
    decisions,
    meetings,
    notifications,
    preferences,
    integrations,
    objectCounts: {
      totalDistinctObjects: baseDemoCount + demoBulkCount + basePeerCount + peerBulkCount,
      demoWorkspaceObjects: baseDemoCount + demoBulkCount,
      peerWorkspaceObjects: basePeerCount + peerBulkCount,
    },
  };
}
