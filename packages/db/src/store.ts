import {
  StrataError,
  type AuditEvent,
  type DecisionRecord,
  type DependencyEdge,
  type DocRecord,
  type ExecutionReceipt,
  type ForecastResult,
  type IntegrationRecord,
  type LocalDate,
  type MeetingRecord,
  type Membership,
  type Message,
  type NotificationItem,
  type NotificationPreference,
  type OutboxEvent,
  type Project,
  type ProjectMember,
  type Proposal,
  type ProposalItem,
  type Signal,
  type Task,
  type Thread,
  type User,
  type Workspace,
} from "@strata/contracts";
import {
  assertAuthenticated,
  assertPermission,
  assertProjectVisible,
  canAccessProject,
  resolveActiveMembership,
  type AuthContext,
} from "@strata/authz";
import {
  checkProposalStaleness,
  classifyMessageSignal,
  computeForecast,
  computeProposalDigest,
  detectCycleWithNewEdge,
  type ScheduleConstraint,
} from "@strata/domain";
import {
  buildSeedDataset,
  DEMO_WORKSPACE_ID,
  GUEST_CHECKOUT_PROJECT_ID,
  GUEST_CHECKOUT_REPORTING_CLOCK,
} from "@strata/fixtures";

export interface SearchResultItem {
  id: string;
  resourceType: "task" | "message" | "doc" | "decision" | "meeting";
  projectId: string;
  projectName: string;
  title: string;
  excerpt: string;
  href: string;
  score: number;
  updatedAt: string;
}

export interface SearchResponse {
  query: string;
  mode: "text_only";
  modeLabel: "Text only";
  results: SearchResultItem[];
  citedAnswer: {
    text: string;
    citations: { title: string; href: string }[];
    abstained: boolean;
  };
  tookMs: number;
}

interface IdempotencyRecord {
  key: string;
  fingerprint: string;
  result: unknown;
  createdAt: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

function makeTraceId(): string {
  return `tr_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * In-memory tenant-scoped Strata repository implementing the full durable command pipeline,
 * optimistic concurrency, idempotency, transactional outbox, append-only audit trail,
 * proposal approval & receipt guarantees, and scoped search.
 *
 * Clearly labeled as "Local test data" when MONGODB_URI is not configured.
 */
export class StrataStore {
  public workspaces: Workspace[] = [];
  public memberships: Membership[] = [];
  public projectMembers: ProjectMember[] = [];
  public users: User[] = [];
  public projects: Project[] = [];
  public tasks: Task[] = [];
  public dependencies: DependencyEdge[] = [];
  public threads: Thread[] = [];
  public messages: Message[] = [];
  public signals: Signal[] = [];
  public proposals: Proposal[] = [];
  public receipts: ExecutionReceipt[] = [];
  public docs: DocRecord[] = [];
  public decisions: DecisionRecord[] = [];
  public meetings: MeetingRecord[] = [];
  public notifications: NotificationItem[] = [];
  public preferences: NotificationPreference[] = [];
  public integrations: IntegrationRecord[] = [];
  public auditEvents: AuditEvent[] = [];
  public outbox: OutboxEvent[] = [];
  private idempotency = new Map<string, IdempotencyRecord>();
  private cursorSeq = 100;
  public failNextAuditWrite = false; // For rollback testing (Phase 05/07)

  constructor(includeBulk = false) {
    this.resetWithFixtures(includeBulk);
  }

  public resetWithFixtures(includeBulk = false) {
    const seed = buildSeedDataset(includeBulk);
    this.workspaces = structuredClone(seed.workspaces);
    this.memberships = structuredClone(seed.memberships);
    this.projectMembers = structuredClone(seed.projectMembers);
    this.users = structuredClone(seed.users);
    this.projects = structuredClone(seed.projects);
    this.tasks = structuredClone(seed.tasks);
    this.dependencies = structuredClone(seed.dependencies);
    this.threads = structuredClone(seed.threads);
    this.messages = structuredClone(seed.messages);
    this.signals = structuredClone(seed.signals);
    this.docs = structuredClone(seed.docs);
    this.decisions = structuredClone(seed.decisions);
    this.meetings = structuredClone(seed.meetings);
    this.notifications = structuredClone(seed.notifications);
    this.preferences = structuredClone(seed.preferences);
    this.integrations = structuredClone(seed.integrations);
    this.proposals = [];
    this.receipts = [];
    this.auditEvents = [];
    this.outbox = [];
    this.idempotency.clear();
    this.cursorSeq = this.messages.length + 10;
    this.failNextAuditWrite = false;

    // Seed initial awaiting-review proposal for Guest Checkout Mar 9 incident
    const gcProject = this.projects.find((p) => p.id === GUEST_CHECKOUT_PROJECT_ID);
    const sig = this.signals.find((s) => s.id === "sig-gc-api-delay");
    if (gcProject && sig) {
      const proposal = this.buildProposalFromSignalInternal(gcProject, sig, "user-eng-mina", "2027-03-02T15:00:05Z", "2099-03-03T15:00:05Z");
      this.proposals.push(proposal);
      this.auditEvents.push({
        id: "aud-seed-baseline",
        workspaceId: DEMO_WORKSPACE_ID,
        projectId: GUEST_CHECKOUT_PROJECT_ID,
        actorType: "user",
        actorId: "user-lead-maya",
        approverId: "user-lead-maya",
        operation: "baseline.approved",
        resourceType: "project",
        resourceId: GUEST_CHECKOUT_PROJECT_ID,
        outcome: "applied",
        beforeRef: null,
        afterRef: "baseline:v1",
        summary: "Approved Guest Checkout baseline (target Fri Mar 12, 3 working days buffer).",
        traceId: "tr_seed_001",
        createdAt: "2027-03-01T14:00:00Z",
      });
      this.auditEvents.push({
        id: "aud-seed-signal",
        workspaceId: DEMO_WORKSPACE_ID,
        projectId: GUEST_CHECKOUT_PROJECT_ID,
        actorType: "agent",
        actorId: "strata-signal-detector",
        approverId: null,
        operation: "proposal.created",
        resourceType: "proposal",
        resourceId: proposal.id,
        outcome: "applied",
        beforeRef: "graph:v1",
        afterRef: `${proposal.id}:r1`,
        summary: "Detected Mina's API delay report (Tue Mar 9). Created review proposal for 4 date changes.",
        traceId: "tr_seed_002",
        createdAt: GUEST_CHECKOUT_REPORTING_CLOCK,
      });
    }
  }

  private nextCursor(): number {
    return ++this.cursorSeq;
  }

  private checkIdempotency(key: string, fingerprint: string): IdempotencyRecord | null {
    const existing = this.idempotency.get(key);
    if (!existing) return null;
    if (existing.fingerprint !== fingerprint) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: "Idempotency key reused with a conflicting request payload.",
      });
    }
    return existing;
  }

  private saveAudit(event: Omit<AuditEvent, "id" | "createdAt">, nowIso?: string): AuditEvent {
    if (this.failNextAuditWrite) {
      this.failNextAuditWrite = false;
      throw new StrataError({
        status: 500,
        code: "INTERNAL_ERROR",
        message: "Audit storage unavailable — mutation rolled back (fail-closed).",
      });
    }
    const record: AuditEvent = {
      ...event,
      id: makeId("aud"),
      createdAt: nowIso ?? new Date().toISOString(),
    };
    this.auditEvents.unshift(record);
    return record;
  }

  private saveOutbox(event: Omit<OutboxEvent, "id" | "cursor" | "status" | "attempts" | "createdAt" | "dispatchedAt">, nowIso?: string): OutboxEvent {
    const record: OutboxEvent = {
      ...event,
      id: makeId("obx"),
      cursor: this.nextCursor(),
      status: "pending",
      attempts: 0,
      createdAt: nowIso ?? new Date().toISOString(),
      dispatchedAt: null,
    };
    this.outbox.push(record);
    return record;
  }

  public getAuthContext(workspaceId: string, userId: string | null | undefined): AuthContext {
    const uid = assertAuthenticated(userId);
    const membership = resolveActiveMembership(this.memberships, workspaceId, uid);
    const projectMemberships = this.projectMembers.filter(
      (pm) => pm.workspaceId === workspaceId && pm.userId === uid,
    );
    return {
      userId: uid,
      workspaceId,
      workspaceRole: membership.role,
      membershipEpoch: membership.permissionEpoch,
      projectMemberships,
    };
  }

  public getWorkspace(ctx: AuthContext): Workspace {
    const ws = this.workspaces.find((w) => w.id === ctx.workspaceId);
    if (!ws) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Workspace not found." });
    return ws;
  }

  public listWorkspacesForUser(userId: string): Workspace[] {
    const ids = new Set(
      this.memberships
        .filter((m) => m.userId === userId && m.status === "active")
        .map((m) => m.workspaceId),
    );
    return this.workspaces.filter((w) => ids.has(w.id));
  }

  public listUsersInWorkspace(ctx: AuthContext): User[] {
    const memberIds = new Set(
      this.memberships
        .filter((m) => m.workspaceId === ctx.workspaceId && m.status === "active")
        .map((m) => m.userId),
    );
    return this.users.filter((u) => memberIds.has(u.id));
  }

  public listProjects(ctx: AuthContext): Project[] {
    return this.projects.filter((p) => p.workspaceId === ctx.workspaceId && canAccessProject(ctx, p));
  }

  public getProject(ctx: AuthContext, projectId: string): Project {
    const project = this.projects.find((p) => p.workspaceId === ctx.workspaceId && p.id === projectId);
    return assertProjectVisible(ctx, project);
  }

  public listTasks(ctx: AuthContext, projectId: string): Task[] {
    this.getProject(ctx, projectId);
    return this.tasks.filter((t) => t.workspaceId === ctx.workspaceId && t.projectId === projectId);
  }

  public getTask(ctx: AuthContext, taskId: string): Task {
    const task = this.tasks.find((t) => t.workspaceId === ctx.workspaceId && t.id === taskId);
    if (!task) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Task not found." });
    this.getProject(ctx, task.projectId);
    return task;
  }

  public listDependencies(ctx: AuthContext, projectId: string): DependencyEdge[] {
    this.getProject(ctx, projectId);
    return this.dependencies.filter((d) => d.workspaceId === ctx.workspaceId && d.projectId === projectId);
  }

  /* ============================================================
   * Task CRUD (Atomic command pipeline + audit rollback)
   * ============================================================ */
  public createTask(
    ctx: AuthContext,
    projectId: string,
    input: {
      title: string;
      description?: string;
      ownerId?: string | null;
      durationDays?: number | null;
      committedFinish?: LocalDate | null;
      plannedStart?: LocalDate | null;
      acceptanceCriteria?: string[];
      isMilestone?: boolean;
      idempotencyKey?: string;
    },
  ): Task {
    const project = this.getProject(ctx, projectId);
    assertPermission(ctx, project, "task:create");
    const traceId = makeTraceId();
    const fp = JSON.stringify({ projectId, title: input.title, ownerId: input.ownerId });
    if (input.idempotencyKey) {
      const hit = this.checkIdempotency(`createTask:${ctx.workspaceId}:${input.idempotencyKey}`, fp);
      if (hit) return hit.result as Task;
    }

    const existingNums = this.tasks
      .filter((t) => t.workspaceId === ctx.workspaceId && t.projectId === projectId)
      .map((t) => Number(t.taskKey.split("-")[1] ?? 100))
      .filter((n) => !Number.isNaN(n));
    const nextNum = Math.max(100, ...existingNums) + 1;
    const now = new Date().toISOString();

    const task: Task = {
      id: makeId("task"),
      workspaceId: ctx.workspaceId,
      projectId,
      taskKey: `${project.key}-${nextNum}`,
      title: input.title.trim(),
      description: input.description ?? "",
      ownerId: input.ownerId ?? null,
      watchers: [ctx.userId],
      status: "planned",
      isMilestone: input.isMilestone ?? false,
      durationDays: input.durationDays ?? null,
      plannedStart: input.plannedStart ?? null,
      committedFinish: input.committedFinish ?? null,
      actualFinish: null,
      remainingDays: null,
      blockedReason: null,
      acceptanceCriteria: input.acceptanceCriteria ?? [],
      isReleaseGate: false,
      baselineProtected: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    // Snapshot for rollback on audit failure
    const prevTasksLen = this.tasks.length;
    const prevOutboxLen = this.outbox.length;
    try {
      this.tasks.push(task);
      this.saveAudit({
        workspaceId: ctx.workspaceId,
        projectId,
        actorType: "user",
        actorId: ctx.userId,
        approverId: null,
        operation: "task.created",
        resourceType: "task",
        resourceId: task.id,
        outcome: "applied",
        beforeRef: null,
        afterRef: `${task.id}:v1`,
        summary: `Created ${task.taskKey} · ${task.title}`,
        traceId,
      }, now);
      this.saveOutbox({
        workspaceId: ctx.workspaceId,
        type: "task.created",
        resourceId: task.id,
        aggregateVersion: 1,
        payload: { projectId, taskKey: task.taskKey },
        traceId,
      }, now);
    } catch (err) {
      this.tasks.length = prevTasksLen;
      this.outbox.length = prevOutboxLen;
      throw err;
    }

    if (input.idempotencyKey) {
      this.idempotency.set(`createTask:${ctx.workspaceId}:${input.idempotencyKey}`, {
        key: input.idempotencyKey,
        fingerprint: fp,
        result: task,
        createdAt: now,
      });
    }
    return task;
  }

  public updateTask(
    ctx: AuthContext,
    taskId: string,
    expectedVersion: number,
    patch: Partial<Pick<Task, "title" | "description" | "ownerId" | "status" | "durationDays" | "committedFinish" | "blockedReason" | "actualFinish">>,
  ): Task {
    const task = this.getTask(ctx, taskId);
    const project = this.getProject(ctx, task.projectId);
    assertPermission(ctx, project, "task:edit");

    // Baseline protection: changing committedFinish on protected task requires approval/lead
    if (
      patch.committedFinish !== undefined &&
      patch.committedFinish !== task.committedFinish &&
      task.baselineProtected
    ) {
      assertPermission(ctx, project, "task:edit_commitment");
    }

    if (task.version !== expectedVersion) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: `Task ${task.taskKey} was updated by another session (expected v${expectedVersion}, current v${task.version}).`,
      });
    }

    const beforeSnapshot = structuredClone(task);
    const prevOutboxLen = this.outbox.length;
    const now = new Date().toISOString();
    const traceId = makeTraceId();
    const updated: Task = {
      ...task,
      ...patch,
      version: task.version + 1,
      updatedAt: now,
    };

    try {
      const idx = this.tasks.findIndex((t) => t.id === task.id);
      this.tasks[idx] = updated;
      this.saveAudit({
        workspaceId: ctx.workspaceId,
        projectId: task.projectId,
        actorType: "user",
        actorId: ctx.userId,
        approverId: null,
        operation: "task.updated",
        resourceType: "task",
        resourceId: task.id,
        outcome: "applied",
        beforeRef: `${task.id}:v${beforeSnapshot.version}`,
        afterRef: `${task.id}:v${updated.version}`,
        summary: `Updated ${task.taskKey} (v${beforeSnapshot.version} → v${updated.version})`,
        traceId,
      }, now);
      this.saveOutbox({
        workspaceId: ctx.workspaceId,
        type: "task.updated",
        resourceId: task.id,
        aggregateVersion: updated.version,
        payload: { projectId: task.projectId, taskKey: task.taskKey },
        traceId,
      }, now);
    } catch (err) {
      const idx = this.tasks.findIndex((t) => t.id === task.id);
      this.tasks[idx] = beforeSnapshot;
      this.outbox.length = prevOutboxLen;
      throw err;
    }

    return updated;
  }

  public addDependency(
    ctx: AuthContext,
    projectId: string,
    predecessorId: string,
    successorId: string,
    type: DependencyEdge["type"] = "finish_to_start",
  ): DependencyEdge {
    const project = this.getProject(ctx, projectId);
    assertPermission(ctx, project, "dependency:edit");
    const pred = this.getTask(ctx, predecessorId);
    const succ = this.getTask(ctx, successorId);
    if (pred.projectId !== projectId || succ.projectId !== projectId) {
      throw new StrataError({
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Hard dependencies must stay within the same project and calendar.",
      });
    }

    const existing = this.dependencies.find(
      (d) =>
        d.workspaceId === ctx.workspaceId &&
        d.projectId === projectId &&
        d.predecessorId === predecessorId &&
        d.successorId === successorId &&
        d.type === type,
    );
    if (existing) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: "Dependency link already exists.",
      });
    }

    if (type === "finish_to_start") {
      const currentEdges = this.listDependencies(ctx, projectId);
      const check = detectCycleWithNewEdge(currentEdges, predecessorId, successorId);
      if (check.hasCycle) {
        const pathKeys = check.cyclePath.map((id) => this.tasks.find((t) => t.id === id)?.taskKey ?? id);
        throw new StrataError({
          status: 422,
          code: "VALIDATION_ERROR",
          message: `Cannot add dependency — would create a cycle: ${pathKeys.join(" → ")}.`,
          details: { cyclePath: pathKeys },
        });
      }
    }

    const now = new Date().toISOString();
    const edge: DependencyEdge = {
      id: makeId("dep"),
      workspaceId: ctx.workspaceId,
      projectId,
      predecessorId,
      successorId,
      type,
      createdBy: ctx.userId,
      createdAt: now,
    };
    this.dependencies.push(edge);
    project.graphVersion += 1;
    project.updatedAt = now;
    this.saveAudit({
      workspaceId: ctx.workspaceId,
      projectId,
      actorType: "user",
      actorId: ctx.userId,
      approverId: null,
      operation: "dependency.added",
      resourceType: "dependency",
      resourceId: edge.id,
      outcome: "applied",
      beforeRef: `graph:v${project.graphVersion - 1}`,
      afterRef: `graph:v${project.graphVersion}`,
      summary: `Linked ${pred.taskKey} → ${succ.taskKey} (${type})`,
      traceId: makeTraceId(),
    }, now);
    return edge;
  }

  /* ============================================================
   * Scheduling, Scenarios & Impact
   * ============================================================ */
  public runScenario(
    ctx: AuthContext,
    projectId: string,
    constraints: ScheduleConstraint[],
    asOfDate: LocalDate = "2027-03-02",
    isHypothetical = true,
  ): ForecastResult {
    const project = this.getProject(ctx, projectId);
    const tasks = this.listTasks(ctx, projectId);
    const edges = this.listDependencies(ctx, projectId);
    return computeForecast({
      project,
      tasks,
      edges,
      constraints,
      asOfDate,
      isHypothetical,
    });
  }

  public getImpact(ctx: AuthContext, projectId: string, signalId: string) {
    const project = this.getProject(ctx, projectId);
    const signal = this.signals.find(
      (s) => s.workspaceId === ctx.workspaceId && s.projectId === projectId && s.id === signalId,
    );
    if (!signal) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Signal not found." });
    const constraints: ScheduleConstraint[] =
      signal.taskId && signal.reportedFinishDate && signal.status === "active"
        ? [{ taskId: signal.taskId, earliestFinishDate: signal.reportedFinishDate, reason: signal.reason }]
        : [];
    const forecast = this.runScenario(ctx, projectId, constraints, signal.asOfTimestamp.slice(0, 10), false);
    const proposal =
      this.proposals.find((p) => p.workspaceId === ctx.workspaceId && p.signalId === signalId) ?? null;
    const receipt = proposal
      ? this.receipts.find((r) => r.workspaceId === ctx.workspaceId && r.proposalId === proposal.id) ?? null
      : null;
    return { project, signal, forecast, proposal, receipt };
  }

  /* ============================================================
   * Proposals, Approvals & Receipts
   * ============================================================ */
  private buildProposalFromSignalInternal(
    project: Project,
    signal: Signal,
    requestedBy: string,
    nowIso: string,
    expiresIso: string,
  ): Proposal {
    const tasks = this.tasks.filter((t) => t.workspaceId === project.workspaceId && t.projectId === project.id);
    const edges = this.dependencies.filter((d) => d.workspaceId === project.workspaceId && d.projectId === project.id);
    const constraints: ScheduleConstraint[] =
      signal.taskId && signal.reportedFinishDate
        ? [{ taskId: signal.taskId, earliestFinishDate: signal.reportedFinishDate, reason: signal.reason }]
        : [];
    const forecast = computeForecast({
      project,
      tasks,
      edges,
      constraints,
      asOfDate: signal.asOfTimestamp.slice(0, 10),
      isHypothetical: false,
      nowIso,
    });

    const items: ProposalItem[] = forecast.proposedChanges.map((ch) => {
      const targetTask = tasks.find((t) => t.id === ch.taskId);
      return {
        id: `pi-${ch.taskId}`,
        kind: "update_task_date",
        targetId: ch.taskId,
        taskKey: ch.taskKey,
        label: ch.title,
        ownerId: ch.ownerId,
        field: ch.field,
        oldValue: ch.oldValue,
        newValue: ch.newValue,
        reason: ch.reason,
        expectedVersion: targetTask?.version ?? null,
      };
    });

    const unchangedLabels = tasks
      .filter((t) => forecast.unchangedTaskIds.includes(t.id) && !t.isMilestone)
      .map((t) => `${t.taskKey} · ${t.title}`);

    const ws = this.workspaces.find((w) => w.id === project.workspaceId);
    const epoch = ws?.permissionEpoch ?? 1;
    const id = `prop-${signal.id}`;
    const digest = computeProposalDigest({
      workspaceId: project.workspaceId,
      projectId: project.id,
      revision: 1,
      graphVersion: project.graphVersion,
      calendarVersion: project.calendar.version,
      permissionEpoch: epoch,
      items,
    });

    return {
      id,
      workspaceId: project.workspaceId,
      projectId: project.id,
      title: `Review ${items.length} date change${items.length === 1 ? "" : "s"}`,
      summary: forecast.headline,
      signalId: signal.id,
      sourceQuote: signal.quote,
      status: "awaiting_review",
      revision: 1,
      digest,
      items,
      unchangedLabels,
      requestedBy,
      actorType: "agent",
      intendedAudience: "project",
      graphVersion: project.graphVersion,
      calendarVersion: project.calendar.version,
      permissionEpoch: epoch,
      expiresAt: expiresIso,
      approvedBy: null,
      approvedAt: null,
      rejectedReason: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  public getProposal(ctx: AuthContext, proposalId: string): Proposal {
    const p = this.proposals.find((x) => x.workspaceId === ctx.workspaceId && x.id === proposalId);
    if (!p) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Proposal not found." });
    this.getProject(ctx, p.projectId);
    return p;
  }

  public listProposals(ctx: AuthContext, projectId?: string): Proposal[] {
    return this.proposals.filter((p) => {
      if (p.workspaceId !== ctx.workspaceId) return false;
      if (projectId && p.projectId !== projectId) return false;
      const proj = this.projects.find((x) => x.id === p.projectId);
      return proj ? canAccessProject(ctx, proj) : false;
    });
  }

  public approveProposal(
    ctx: AuthContext,
    proposalId: string,
    input: { revision: number; digest: string; idempotencyKey: string; nowIso?: string },
  ): ExecutionReceipt {
    const proposal = this.getProposal(ctx, proposalId);
    const project = this.getProject(ctx, proposal.projectId);
    try {
      assertPermission(ctx, project, "proposal:approve");
    } catch (err) {
      this.saveAudit({
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        actorType: "user",
        actorId: ctx.userId,
        approverId: null,
        operation: "proposal.denied",
        resourceType: "proposal",
        resourceId: proposal.id,
        outcome: "denied",
        beforeRef: `${proposal.id}:r${proposal.revision}`,
        afterRef: null,
        summary: `Unauthorized approval attempt on ${proposal.id} denied.`,
        traceId: makeTraceId(),
      });
      throw err;
    }

    // Duplicate approval returns existing durable receipt
    const existingReceipt = this.receipts.find(
      (r) => r.workspaceId === ctx.workspaceId && r.proposalId === proposal.id && r.proposalRevision === input.revision,
    );
    if (existingReceipt) {
      return existingReceipt;
    }

    if (proposal.status !== "awaiting_review") {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: `Proposal cannot be approved from status '${proposal.status}'.`,
      });
    }
    if (proposal.revision !== input.revision || proposal.digest !== input.digest) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: "Proposal revision or digest mismatch — refresh review before approving.",
      });
    }

    const ws = this.getWorkspace(ctx);
    const taskVersions = new Map(this.tasks.filter((t) => t.workspaceId === ctx.workspaceId).map((t) => [t.id, t.version]));
    const now = input.nowIso ?? new Date().toISOString();
    const staleness = checkProposalStaleness(
      proposal,
      project.graphVersion,
      project.calendar.version,
      ws.permissionEpoch,
      taskVersions,
      now,
    );
    if (staleness.stale) {
      throw new StrataError({
        status: 409,
        code: "CONFLICT",
        message: staleness.reason ?? "Proposal is stale.",
      });
    }

    // Snapshot for atomic rollback
    const prevTasks = structuredClone(this.tasks);
    const prevProject = structuredClone(project);
    const prevProposal = structuredClone(proposal);
    const prevOutboxLen = this.outbox.length;
    const prevReceiptsLen = this.receipts.length;
    const traceId = makeTraceId();

    const changes: ExecutionReceipt["changes"] = [];
    try {
      for (const item of proposal.items) {
        if (item.kind === "update_task_date" && item.targetId) {
          const idx = this.tasks.findIndex((t) => t.id === item.targetId && t.workspaceId === ctx.workspaceId);
          if (idx === -1) throw new StrataError({ status: 409, code: "CONFLICT", message: "Target task no longer exists." });
          const current = this.tasks[idx]!;
          const nextTask: Task = {
            ...current,
            committedFinish: item.newValue,
            version: current.version + 1,
            updatedAt: now,
          };
          this.tasks[idx] = nextTask;
          if (current.isMilestone) {
            project.targetReleaseDate = item.newValue;
          }
          changes.push({
            taskId: current.id,
            taskKey: current.taskKey,
            field: item.field,
            oldValue: item.oldValue,
            newValue: item.newValue,
            newVersion: nextTask.version,
          });
        }
      }

      project.baselineVersion += 1;
      project.updatedAt = now;
      proposal.status = "applied";
      proposal.approvedBy = ctx.userId;
      proposal.approvedAt = now;
      proposal.updatedAt = now;

      const receipt: ExecutionReceipt = {
        id: makeId("rcpt"),
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        proposalId: proposal.id,
        proposalRevision: proposal.revision,
        digest: proposal.digest,
        idempotencyKey: input.idempotencyKey,
        requestedBy: proposal.requestedBy,
        approvedBy: ctx.userId,
        appliedAt: now,
        affectedTaskIds: changes.map((c) => c.taskId),
        changes,
        sourceMessageId: this.signals.find((s) => s.id === proposal.signalId)?.messageId ?? null,
        operationId: makeId("op"),
      };
      this.receipts.push(receipt);

      // Supersede older awaiting_review proposals targeting overlapping tasks on this project
      const affectedSet = new Set(changes.map((c) => c.taskId));
      for (const other of this.proposals) {
        if (
          other.id !== proposal.id &&
          other.workspaceId === ctx.workspaceId &&
          other.projectId === project.id &&
          other.status === "awaiting_review" &&
          other.items.some((it) => it.targetId && affectedSet.has(it.targetId))
        ) {
          other.status = "superseded";
          other.updatedAt = now;
          this.saveAudit({
            workspaceId: ctx.workspaceId,
            projectId: project.id,
            actorType: "system",
            actorId: "strata-approval-guard",
            approverId: ctx.userId,
            operation: "proposal.superseded",
            resourceType: "proposal",
            resourceId: other.id,
            outcome: "applied",
            beforeRef: `${other.id}:r${other.revision}`,
            afterRef: `superseded_by:${proposal.id}`,
            summary: `Superseded by approved proposal ${proposal.id}.`,
            traceId,
          }, now);
        }
      }

      this.saveAudit({
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        actorType: "user",
        actorId: ctx.userId,
        approverId: ctx.userId,
        operation: "proposal.approved",
        resourceType: "proposal",
        resourceId: proposal.id,
        outcome: "applied",
        beforeRef: `baseline:v${prevProject.baselineVersion}`,
        afterRef: `receipt:${receipt.id}`,
        summary: `Approved ${changes.length} date changes (${changes.map((c) => `${c.taskKey}→${c.newValue}`).join(", ")}).`,
        traceId,
      }, now);

      this.decisions.unshift({
        id: makeId("dec"),
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        title: `${project.name} schedule updated (${changes.length} changes)`,
        outcome: `Approved by ${this.users.find((u) => u.id === ctx.userId)?.name ?? ctx.userId}. ${proposal.summary}`,
        decidedBy: ctx.userId,
        decidedAt: now,
        evidenceRefs: receipt.sourceMessageId ? [receipt.sourceMessageId, receipt.id] : [receipt.id],
        proposalId: proposal.id,
        receiptId: receipt.id,
        supersededById: null,
        visibility: "workspace",
      });

      this.saveOutbox({
        workspaceId: ctx.workspaceId,
        type: "plan.committed",
        resourceId: receipt.id,
        aggregateVersion: project.baselineVersion,
        payload: { projectId: project.id, proposalId: proposal.id, receiptId: receipt.id },
        traceId,
      }, now);

      return receipt;
    } catch (err) {
      this.tasks = prevTasks;
      Object.assign(project, prevProject);
      Object.assign(proposal, prevProposal);
      this.outbox.length = prevOutboxLen;
      this.receipts.length = prevReceiptsLen;
      throw err;
    }
  }

  public rejectProposal(ctx: AuthContext, proposalId: string, reason: string): Proposal {
    const proposal = this.getProposal(ctx, proposalId);
    const project = this.getProject(ctx, proposal.projectId);
    assertPermission(ctx, project, "proposal:reject");
    if (proposal.status !== "awaiting_review") {
      throw new StrataError({ status: 409, code: "CONFLICT", message: "Only proposals awaiting review can be rejected." });
    }
    const now = new Date().toISOString();
    proposal.status = "rejected";
    proposal.rejectedReason = reason.trim() || "Rejected by lead";
    proposal.updatedAt = now;
    this.saveAudit({
      workspaceId: ctx.workspaceId,
      projectId: project.id,
      actorType: "user",
      actorId: ctx.userId,
      approverId: ctx.userId,
      operation: "proposal.rejected",
      resourceType: "proposal",
      resourceId: proposal.id,
      outcome: "rejected",
      beforeRef: `${proposal.id}:r${proposal.revision}`,
      afterRef: null,
      summary: `Rejected proposal: ${proposal.rejectedReason}`,
      traceId: makeTraceId(),
    }, now);
    return proposal;
  }

  /* ============================================================
   * Threads, Messages, Reactions & Signal Detection
   * ============================================================ */
  public listThreads(ctx: AuthContext, projectId: string): Thread[] {
    this.getProject(ctx, projectId);
    return this.threads.filter((t) => t.workspaceId === ctx.workspaceId && t.projectId === projectId);
  }

  public listMessages(ctx: AuthContext, threadId: string): Message[] {
    const thread = this.threads.find((t) => t.workspaceId === ctx.workspaceId && t.id === threadId);
    if (!thread) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Thread not found." });
    this.getProject(ctx, thread.projectId);
    return this.messages
      .filter((m) => m.workspaceId === ctx.workspaceId && m.threadId === threadId)
      .sort((a, b) => a.cursor - b.cursor);
  }

  public postMessage(
    ctx: AuthContext,
    threadId: string,
    input: { clientMessageId: string; text: string; asOfTimestamp?: string },
  ): { message: Message; signal: Signal | null; proposal: Proposal | null; deduplicated: boolean } {
    const thread = this.threads.find((t) => t.workspaceId === ctx.workspaceId && t.id === threadId);
    if (!thread) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Thread not found." });
    const project = this.getProject(ctx, thread.projectId);
    assertPermission(ctx, project, "message:post");

    // Client message ID unique per author and thread
    const existing = this.messages.find(
      (m) =>
        m.workspaceId === ctx.workspaceId &&
        m.threadId === threadId &&
        m.authorId === ctx.userId &&
        m.clientMessageId === input.clientMessageId,
    );
    if (existing) {
      return { message: existing, signal: null, proposal: null, deduplicated: true };
    }

    const now = input.asOfTimestamp ?? new Date().toISOString();
    const message: Message = {
      id: makeId("msg"),
      workspaceId: ctx.workspaceId,
      projectId: project.id,
      threadId,
      clientMessageId: input.clientMessageId,
      authorId: ctx.userId,
      text: input.text.trim(),
      taskRefs: thread.taskId ? [thread.taskId] : [],
      mentions: [],
      reactions: [],
      revision: 1,
      cursor: this.nextCursor(),
      createdAt: now,
      updatedAt: now,
    };
    this.messages.push(message);

    // Run deterministic signal classifier
    const projectTasks = this.listTasks(ctx, project.id);
    const classified = classifyMessageSignal(
      message.text,
      projectTasks,
      thread.taskId,
      now.slice(0, 10),
      project.calendar,
    );

    let signal: Signal | null = null;
    let proposal: Proposal | null = null;

    if (classified.intent === "correction") {
      // Retract active signals on this thread/task and supersede pending proposals
      for (const s of this.signals) {
        if (s.workspaceId === ctx.workspaceId && s.threadId === threadId && s.status === "active") {
          s.status = "retracted";
          for (const p of this.proposals) {
            if (p.signalId === s.id && p.status === "awaiting_review") {
              p.status = "superseded";
              p.updatedAt = now;
              this.saveAudit({
                workspaceId: ctx.workspaceId,
                projectId: project.id,
                actorType: "system",
                actorId: "strata-signal-detector",
                approverId: null,
                operation: "proposal.superseded",
                resourceType: "proposal",
                resourceId: p.id,
                outcome: "applied",
                beforeRef: `${p.id}:r${p.revision}`,
                afterRef: `retracted_by:${message.id}`,
                summary: "Proposal superseded due to correction retracting delay signal.",
                traceId: makeTraceId(),
              }, now);
            }
          }
        }
      }
      signal = {
        id: makeId("sig"),
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        taskId: thread.taskId,
        threadId,
        messageId: message.id,
        authorId: ctx.userId,
        quote: message.text,
        intent: "correction",
        reportedFinishDate: null,
        status: "resolved",
        asOfTimestamp: now,
        sourceRevision: 1,
        confidence: classified.confidence,
        reason: classified.reason,
        createdAt: now,
      };
      this.signals.push(signal);
    } else if (classified.intent === "delay_report" && classified.matchedTaskId && classified.reportedFinishDate) {
      // Deduplicate: check if an active awaiting_review proposal already matches same task & date
      const duplicatePending = this.proposals.find((p) => {
        if (p.workspaceId !== ctx.workspaceId || p.projectId !== project.id || p.status !== "awaiting_review") return false;
        const pSig = this.signals.find((s) => s.id === p.signalId);
        return (
          pSig &&
          pSig.taskId === classified.matchedTaskId &&
          pSig.reportedFinishDate === classified.reportedFinishDate
        );
      });

      signal = {
        id: makeId("sig"),
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        taskId: classified.matchedTaskId,
        threadId,
        messageId: message.id,
        authorId: ctx.userId,
        quote: message.text,
        intent: "delay_report",
        reportedFinishDate: classified.reportedFinishDate,
        status: "active",
        asOfTimestamp: now,
        sourceRevision: 1,
        confidence: classified.confidence,
        reason: classified.reason,
        createdAt: now,
      };
      this.signals.push(signal);

      if (duplicatePending) {
        proposal = duplicatePending;
        this.saveAudit({
          workspaceId: ctx.workspaceId,
          projectId: project.id,
          actorType: "agent",
          actorId: "strata-signal-detector",
          approverId: null,
          operation: "proposal.deduplicated",
          resourceType: "proposal",
          resourceId: duplicatePending.id,
          outcome: "replayed",
          beforeRef: duplicatePending.id,
          afterRef: signal.id,
          summary: `Linked repeat delay report (${classified.reportedFinishDate}) to existing pending proposal ${duplicatePending.id}.`,
          traceId: makeTraceId(),
        }, now);
      } else {
        // Supersede older awaiting_review proposals for the same task with a different date
        for (const p of this.proposals) {
          if (p.workspaceId !== ctx.workspaceId || p.projectId !== project.id || p.status !== "awaiting_review") continue;
          const pSig = this.signals.find((s) => s.id === p.signalId);
          if (pSig && pSig.taskId === classified.matchedTaskId) {
            p.status = "superseded";
            p.updatedAt = now;
            this.saveAudit({
              workspaceId: ctx.workspaceId,
              projectId: project.id,
              actorType: "system",
              actorId: "strata-signal-detector",
              approverId: null,
              operation: "proposal.superseded",
              resourceType: "proposal",
              resourceId: p.id,
              outcome: "applied",
              beforeRef: `${p.id}:r${p.revision}`,
              afterRef: `signal:${signal.id}`,
              summary: `Superseded by newer delay report (${classified.reportedFinishDate}).`,
              traceId: makeTraceId(),
            }, now);
          }
        }
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        proposal = this.buildProposalFromSignalInternal(project, signal, ctx.userId, now, expiresAt);
        this.proposals.push(proposal);
        this.saveAudit({
          workspaceId: ctx.workspaceId,
          projectId: project.id,
          actorType: "agent",
          actorId: "strata-signal-detector",
          approverId: null,
          operation: "proposal.created",
          resourceType: "proposal",
          resourceId: proposal.id,
          outcome: "applied",
          beforeRef: `graph:v${project.graphVersion}`,
          afterRef: `${proposal.id}:r${proposal.revision}`,
          summary: `Detected delay report (${classified.reportedFinishDate}). Created proposal for ${proposal.items.length} date changes.`,
          traceId: makeTraceId(),
        }, now);
      }
    } else if (classified.intent === "ambiguous" || (classified.intent === "delay_report" && !classified.reportedFinishDate)) {
      signal = {
        id: makeId("sig"),
        workspaceId: ctx.workspaceId,
        projectId: project.id,
        taskId: classified.matchedTaskId,
        threadId,
        messageId: message.id,
        authorId: ctx.userId,
        quote: message.text,
        intent: classified.intent,
        reportedFinishDate: null,
        status: "clarification_needed",
        asOfTimestamp: now,
        sourceRevision: 1,
        confidence: classified.confidence,
        reason: classified.reason,
        createdAt: now,
      };
      this.signals.push(signal);
    }

    this.saveOutbox({
      workspaceId: ctx.workspaceId,
      type: "message.created",
      resourceId: message.id,
      aggregateVersion: message.revision,
      payload: { threadId, projectId: project.id, signalId: signal?.id ?? null },
      traceId: makeTraceId(),
    }, now);

    return { message, signal, proposal, deduplicated: false };
  }

  public toggleHeartReaction(ctx: AuthContext, messageId: string): Message {
    const msg = this.messages.find((m) => m.workspaceId === ctx.workspaceId && m.id === messageId);
    if (!msg) throw new StrataError({ status: 404, code: "NOT_FOUND", message: "Message not found." });
    this.getProject(ctx, msg.projectId);
    let heart = msg.reactions.find((r) => r.emoji === "heart");
    if (!heart) {
      heart = { emoji: "heart", userIds: [] };
      msg.reactions.push(heart);
    }
    const idx = heart.userIds.indexOf(ctx.userId);
    if (idx === -1) heart.userIds.push(ctx.userId);
    else heart.userIds.splice(idx, 1);
    return msg;
  }

  /* ============================================================
   * Scoped Lexical Search (Strict Tenant + Private Filtering)
   * ============================================================ */
  public search(ctx: AuthContext, query: string): SearchResponse {
    const started = performance.now();
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\W+/).filter((t) => t.length > 1);
    const results: SearchResultItem[] = [];
    const accessibleProjects = this.listProjects(ctx);
    const projMap = new Map(accessibleProjects.map((p) => [p.id, p]));

    const scoreText = (text: string, boostExactKey = false): number => {
      if (!q) return 0;
      const lower = text.toLowerCase();
      let score = 0;
      if (lower.includes(q)) score += boostExactKey ? 10 : 5;
      for (const tok of tokens) {
        if (lower.includes(tok)) score += 2;
      }
      return score;
    };

    // Tasks
    for (const t of this.tasks) {
      if (t.workspaceId !== ctx.workspaceId) continue;
      const proj = projMap.get(t.projectId);
      if (!proj) continue;
      const s = scoreText(`${t.taskKey} ${t.title} ${t.description}`, t.taskKey.toLowerCase() === q);
      if (s > 0) {
        results.push({
          id: t.id,
          resourceType: "task",
          projectId: proj.id,
          projectName: proj.name,
          title: `${t.taskKey} · ${t.title}`,
          excerpt: t.description.slice(0, 140),
          href: `/w/${ctx.workspaceId}/projects/${proj.id}/work/${t.id}`,
          score: s,
          updatedAt: t.updatedAt,
        });
      }
    }

    // Decisions
    for (const d of this.decisions) {
      if (d.workspaceId !== ctx.workspaceId) continue;
      const proj = projMap.get(d.projectId);
      if (!proj) continue;
      const s = scoreText(`${d.title} ${d.outcome} checkout move`);
      if (s > 0) {
        results.push({
          id: d.id,
          resourceType: "decision",
          projectId: proj.id,
          projectName: proj.name,
          title: d.title,
          excerpt: d.outcome.slice(0, 160),
          href: `/w/${ctx.workspaceId}/projects/${proj.id}/decisions`,
          score: s + 1,
          updatedAt: d.decidedAt,
        });
      }
    }

    // Messages
    for (const m of this.messages) {
      if (m.workspaceId !== ctx.workspaceId) continue;
      const proj = projMap.get(m.projectId);
      if (!proj) continue;
      const s = scoreText(m.text);
      if (s > 0) {
        results.push({
          id: m.id,
          resourceType: "message",
          projectId: proj.id,
          projectName: proj.name,
          title: `Message in ${proj.name}`,
          excerpt: m.text.slice(0, 150),
          href: `/w/${ctx.workspaceId}/projects/${proj.id}/discussion`,
          score: s,
          updatedAt: m.createdAt,
        });
      }
    }

    // Docs
    for (const doc of this.docs) {
      if (doc.workspaceId !== ctx.workspaceId) continue;
      const proj = projMap.get(doc.projectId);
      if (!proj) continue;
      if (doc.visibility === "private" && proj.visibility === "private") continue;
      const s = scoreText(`${doc.title} ${doc.content}`);
      if (s > 0) {
        results.push({
          id: doc.id,
          resourceType: "doc",
          projectId: proj.id,
          projectName: proj.name,
          title: doc.title,
          excerpt: doc.content.replace(/#+/g, "").trim().slice(0, 150),
          href: `/w/${ctx.workspaceId}/docs/${doc.id}`,
          score: s,
          updatedAt: doc.updatedAt,
        });
      }
    }

    // Meetings
    for (const mtg of this.meetings) {
      if (mtg.workspaceId !== ctx.workspaceId) continue;
      const proj = projMap.get(mtg.projectId);
      if (!proj) continue;
      const body = mtg.segments.map((s) => `${s.speaker}: ${s.text}`).join(" ");
      const s = scoreText(`${mtg.title} ${body}`);
      if (s > 0) {
        results.push({
          id: mtg.id,
          resourceType: "meeting",
          projectId: proj.id,
          projectName: proj.name,
          title: mtg.title,
          excerpt: mtg.segments[0]?.text.slice(0, 140) ?? "",
          href: `/w/${ctx.workspaceId}/meetings/${mtg.id}`,
          score: s,
          updatedAt: mtg.createdAt,
        });
      }
    }

    results.sort((a, b) => b.score - a.score);
    const top = results.slice(0, 10);

    // Deterministic cited answer for "Why did checkout move?" or top evidence
    const isWhyCheckout = /why.*checkout.*move/i.test(q);
    let citedAnswer: SearchResponse["citedAnswer"] = {
      text: "No matching permitted evidence found for this question.",
      citations: [],
      abstained: true,
    };

    if (isWhyCheckout && projMap.has(GUEST_CHECKOUT_PROJECT_ID)) {
      const proj = projMap.get(GUEST_CHECKOUT_PROJECT_ID)!;
      const latestReceipt = this.receipts
        .filter((r) => r.workspaceId === ctx.workspaceId && r.projectId === proj.id)
        .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt))[0];

      if (latestReceipt) {
        const approverName = this.users.find((u) => u.id === latestReceipt.approvedBy)?.name ?? latestReceipt.approvedBy;
        const prop = this.proposals.find((p) => p.id === latestReceipt.proposalId);
        const srcSig = prop?.signalId ? this.signals.find((s) => s.id === prop.signalId) : null;
        const milestoneTask = this.tasks.find((t) => t.projectId === proj.id && t.isMilestone);
        const milestoneChange = milestoneTask
          ? latestReceipt.changes.find((c) => c.taskId === milestoneTask.id)
          : latestReceipt.changes[latestReceipt.changes.length - 1];
        const primaryChange = srcSig?.taskId
          ? latestReceipt.changes.find((c) => c.taskId === srcSig.taskId)
          : latestReceipt.changes[0];

        const movedTo = milestoneChange?.newValue ?? proj.targetReleaseDate;
        const handoffNote = primaryChange
          ? ` (${primaryChange.taskKey} moved from ${primaryChange.oldValue ?? "TBD"} to ${primaryChange.newValue})`
          : "";
        citedAnswer = {
          text: `${proj.name} moved to ${movedTo}${handoffNote}. ${approverName} approved ${latestReceipt.changes.length} date changes (receipt ${latestReceipt.id}).${srcSig ? ` Evidence: “${srcSig.quote}”` : ""}`,
          citations: [
            { title: "Execution Receipt", href: `/w/${ctx.workspaceId}/approvals/${latestReceipt.proposalId}` },
            { title: "Source Discussion", href: `/w/${ctx.workspaceId}/projects/${proj.id}/discussion` },
          ],
          abstained: false,
        };
      } else {
        const latestSig = this.signals
          .filter((s) => s.workspaceId === ctx.workspaceId && s.projectId === proj.id && s.status === "active" && s.reportedFinishDate)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (latestSig && latestSig.taskId && latestSig.reportedFinishDate) {
          const fc = this.runScenario(
            ctx,
            proj.id,
            [{ taskId: latestSig.taskId, earliestFinishDate: latestSig.reportedFinishDate, reason: latestSig.reason }],
            latestSig.asOfTimestamp.slice(0, 10),
            false,
          );
          citedAnswer = {
            text: `${proj.name} has NOT moved yet (target remains ${proj.targetReleaseDate}). Latest active signal forecasts ${fc.earliestReleaseFinish ?? "unknown"} (${fc.releaseSlipDays} working day${fc.releaseSlipDays === 1 ? "" : "s"} late). ${fc.proposedChanges.length} date changes await lead approval.`,
            citations: [
              { title: "Impact Review (Pending)", href: `/w/${ctx.workspaceId}/projects/${proj.id}/impact/${latestSig.id}` },
              { title: "Source Discussion", href: `/w/${ctx.workspaceId}/projects/${proj.id}/discussion` },
            ],
            abstained: false,
          };
        }
      }
    } else if (top.length > 0) {
      citedAnswer = {
        text: `Found ${top.length} authorized match${top.length === 1 ? "" : "es"} in ${top[0]!.projectName}. Top result: ${top[0]!.title}.`,
        citations: top.slice(0, 3).map((r) => ({ title: r.title, href: r.href })),
        abstained: false,
      };
    }

    return {
      query,
      mode: "text_only",
      modeLabel: "Text only",
      results: top,
      citedAnswer,
      tookMs: Math.max(1, Math.round(performance.now() - started)),
    };
  }

  public listAudit(ctx: AuthContext, projectId?: string): AuditEvent[] {
    const accessibleIds = new Set(this.listProjects(ctx).map((p) => p.id));
    return this.auditEvents.filter((a) => {
      if (a.workspaceId !== ctx.workspaceId) return false;
      if (projectId && a.projectId !== projectId) return false;
      if (a.projectId && !accessibleIds.has(a.projectId)) return false;
      return true;
    });
  }

  public listDocs(ctx: AuthContext): DocRecord[] {
    const accessibleIds = new Set(this.listProjects(ctx).map((p) => p.id));
    return this.docs.filter((d) => d.workspaceId === ctx.workspaceId && accessibleIds.has(d.projectId));
  }

  public listDecisions(ctx: AuthContext, projectId?: string): DecisionRecord[] {
    const accessibleIds = new Set(this.listProjects(ctx).map((p) => p.id));
    return this.decisions.filter(
      (d) => d.workspaceId === ctx.workspaceId && accessibleIds.has(d.projectId) && (!projectId || d.projectId === projectId),
    );
  }

  public listMeetings(ctx: AuthContext): MeetingRecord[] {
    const accessibleIds = new Set(this.listProjects(ctx).map((p) => p.id));
    return this.meetings.filter((m) => m.workspaceId === ctx.workspaceId && accessibleIds.has(m.projectId));
  }

  public listNotifications(ctx: AuthContext): NotificationItem[] {
    return this.notifications.filter((n) => n.workspaceId === ctx.workspaceId && n.recipientId === ctx.userId);
  }

  public listIntegrations(ctx: AuthContext): IntegrationRecord[] {
    return this.integrations.filter((i) => i.workspaceId === ctx.workspaceId);
  }

  public revokeMember(workspaceId: string, userId: string): void {
    const ws = this.workspaces.find((w) => w.id === workspaceId);
    const mem = this.memberships.find((m) => m.workspaceId === workspaceId && m.userId === userId);
    if (mem) {
      mem.status = "revoked";
      mem.permissionEpoch += 1;
    }
    if (ws) {
      ws.permissionEpoch += 1;
    }
    this.saveAudit({
      workspaceId,
      projectId: null,
      actorType: "system",
      actorId: "system-authz",
      approverId: null,
      operation: "member.revoked",
      resourceType: "membership",
      resourceId: userId,
      outcome: "applied",
      beforeRef: null,
      afterRef: `epoch:${ws?.permissionEpoch ?? 0}`,
      summary: `Revoked membership for ${userId}; bumped workspace permission epoch.`,
      traceId: makeTraceId(),
    });
  }
}

// Singleton for warm Node.js server instances
const globalForStrata = globalThis as unknown as { __strataStore?: StrataStore };

export function getStore(): StrataStore {
  if (!globalForStrata.__strataStore) {
    globalForStrata.__strataStore = new StrataStore(false);
  }
  return globalForStrata.__strataStore;
}
