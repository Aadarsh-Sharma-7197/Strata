import type {
  DependencyEdge,
  ForecastResult,
  ForecastTaskRow,
  LocalDate,
  Project,
  Task,
  WorkCalendar,
} from "@strata/contracts";
import { addWorkingDays, diffWorkingDays, formatShortDate, maxLocalDate, nextWorkingDay } from "./calendar";

export interface CycleCheckResult {
  hasCycle: boolean;
  cyclePath: string[];
}

export function getHardEdges(edges: DependencyEdge[]): DependencyEdge[] {
  return edges.filter((e) => e.type === "finish_to_start");
}

/**
 * Checks whether adding an edge (predecessorId -> successorId) would create a cycle
 * or self-link. Returns the readable offending path of task IDs.
 */
export function detectCycleWithNewEdge(
  edges: DependencyEdge[],
  predecessorId: string,
  successorId: string,
): CycleCheckResult {
  if (predecessorId === successorId) {
    return { hasCycle: true, cyclePath: [predecessorId, successorId] };
  }
  const hard = getHardEdges(edges);
  const adj = new Map<string, string[]>();
  for (const e of hard) {
    const list = adj.get(e.predecessorId) ?? [];
    list.push(e.successorId);
    adj.set(e.predecessorId, list);
  }
  // DFS from successorId looking for predecessorId
  const visited = new Set<string>();
  const path: string[] = [];

  function dfs(node: string): boolean {
    if (node === predecessorId) {
      path.push(node);
      return true;
    }
    if (visited.has(node)) return false;
    visited.add(node);
    path.push(node);
    for (const next of adj.get(node) ?? []) {
      if (dfs(next)) return true;
    }
    path.pop();
    return false;
  }

  if (dfs(successorId)) {
    return { hasCycle: true, cyclePath: [predecessorId, ...path] };
  }
  return { hasCycle: false, cyclePath: [] };
}

export function topologicalSort(tasks: Task[], edges: DependencyEdge[]): Task[] {
  const hard = getHardEdges(edges);
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const t of tasks) {
    inDegree.set(t.id, 0);
    adj.set(t.id, []);
  }
  for (const e of hard) {
    if (!taskMap.has(e.predecessorId) || !taskMap.has(e.successorId)) continue;
    adj.get(e.predecessorId)!.push(e.successorId);
    inDegree.set(e.successorId, (inDegree.get(e.successorId) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }
  queue.sort();

  const ordered: Task[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    ordered.push(taskMap.get(id)!);
    for (const next of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
        queue.sort();
      }
    }
  }

  if (ordered.length !== tasks.length) {
    throw new Error("Dependency graph contains a cycle.");
  }
  return ordered;
}

export interface ScheduleConstraint {
  taskId: string;
  /** Lower bound on finish date (e.g., Mina reports API ready Tue Mar 9) */
  earliestFinishDate: LocalDate;
  reason: string;
}

export interface ComputeForecastInput {
  project: Pick<Project, "id" | "name" | "calendar" | "targetReleaseDate" | "baselineVersion" | "graphVersion">;
  tasks: Task[];
  edges: DependencyEdge[];
  constraints: ScheduleConstraint[];
  asOfDate: LocalDate;
  isHypothetical?: boolean;
  nowIso?: string;
}

function getEffectiveDuration(task: Task): number | null {
  if (task.isMilestone) return 0;
  if (task.remainingDays !== null && task.status === "in_progress") return task.remainingDays;
  return task.durationDays;
}

function computePass(
  ordered: Task[],
  hardEdges: DependencyEdge[],
  calendar: WorkCalendar,
  constraintMap: Map<string, ScheduleConstraint>,
): Map<string, { start: LocalDate | null; finish: LocalDate | null; unknown: boolean; drivingPreds: string[] }> {
  const predsByTask = new Map<string, string[]>();
  for (const t of ordered) predsByTask.set(t.id, []);
  for (const e of hardEdges) {
    predsByTask.get(e.successorId)?.push(e.predecessorId);
  }

  const out = new Map<
    string,
    { start: LocalDate | null; finish: LocalDate | null; unknown: boolean; drivingPreds: string[] }
  >();

  for (const task of ordered) {
    const preds = predsByTask.get(task.id) ?? [];
    const constraint = constraintMap.get(task.id);

    // Completed task uses actual finish
    if (task.status === "done" && task.actualFinish) {
      out.set(task.id, {
        start: task.plannedStart ?? task.actualFinish,
        finish: task.actualFinish,
        unknown: false,
        drivingPreds: [],
      });
      continue;
    }

    // Check predecessor finish dates
    const predFinishes: { id: string; finish: LocalDate }[] = [];
    let anyPredUnknown = false;
    for (const pId of preds) {
      const pRes = out.get(pId);
      if (!pRes || pRes.unknown || !pRes.finish) {
        anyPredUnknown = true;
      } else {
        predFinishes.push({ id: pId, finish: pRes.finish });
      }
    }

    const latestPredFinish = maxLocalDate(predFinishes.map((p) => p.finish));
    const drivingPreds = latestPredFinish
      ? predFinishes.filter((p) => p.finish === latestPredFinish).map((p) => p.id)
      : [];

    if (task.isMilestone) {
      // Zero-duration release milestone may occur on the same day as its latest required finish
      let finish: LocalDate | null = latestPredFinish ?? task.committedFinish;
      if (constraint && (!finish || constraint.earliestFinishDate > finish)) {
        finish = constraint.earliestFinishDate;
      }
      out.set(task.id, {
        start: finish,
        finish,
        unknown: anyPredUnknown && !finish,
        drivingPreds,
      });
      continue;
    }

    // No predecessors: use committed/planned finish or constraint
    if (preds.length === 0) {
      let finish = task.committedFinish;
      if (constraint) {
        finish = constraint.earliestFinishDate;
      }
      const start = task.plannedStart ?? finish;
      out.set(task.id, {
        start,
        finish,
        unknown: finish === null,
        drivingPreds: [],
      });
      continue;
    }

    // Has hard predecessors: starts on the NEXT working day after latest predecessor finish
    const dur = getEffectiveDuration(task);
    if (anyPredUnknown || !latestPredFinish) {
      out.set(task.id, {
        start: null,
        finish: task.committedFinish,
        unknown: true,
        drivingPreds,
      });
      continue;
    }

    const start = nextWorkingDay(latestPredFinish, calendar);
    if (dur === null) {
      out.set(task.id, {
        start,
        finish: null,
        unknown: true,
        drivingPreds,
      });
      continue;
    }

    let finish = addWorkingDays(start, dur, calendar, true);
    if (constraint && constraint.earliestFinishDate > finish) {
      finish = constraint.earliestFinishDate;
    }

    out.set(task.id, {
      start,
      finish,
      unknown: false,
      drivingPreds,
    });
  }

  return out;
}

/**
 * Pure deterministic scheduling engine. Zero network, zero AI, zero side effects.
 * Always computes from committed baseline + active constraints.
 */
export function computeForecast(input: ComputeForecastInput): ForecastResult {
  const { project, tasks, edges, constraints, asOfDate } = input;
  const isHypothetical = input.isHypothetical ?? false;
  const hardEdges = getHardEdges(edges);
  const ordered = topologicalSort(tasks, edges);

  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const constraintMap = new Map<string, ScheduleConstraint>();
  for (const c of constraints) {
    const existing = constraintMap.get(c.taskId);
    if (!existing || c.earliestFinishDate > existing.earliestFinishDate) {
      constraintMap.set(c.taskId, c);
    }
  }

  // Baseline pass (no constraints)
  const baselinePass = computePass(ordered, hardEdges, project.calendar, new Map());
  // Forecast pass (with active constraints)
  const forecastPass = computePass(ordered, hardEdges, project.calendar, constraintMap);

  const milestone = ordered.find((t) => t.isMilestone);
  const baselineMilestoneFinish = milestone ? baselinePass.get(milestone.id)?.finish ?? null : null;
  const forecastMilestoneFinish = milestone ? forecastPass.get(milestone.id)?.finish ?? null : null;

  // Determine tied limiting paths back from milestone
  const limitingPaths: string[][] = [];
  const criticalTaskIds = new Set<string>();
  if (milestone) {
    const walk = (id: string, acc: string[]) => {
      const nextAcc = [id, ...acc];
      const preds = forecastPass.get(id)?.drivingPreds ?? [];
      if (preds.length === 0) {
        limitingPaths.push(nextAcc);
        for (const node of nextAcc) criticalTaskIds.add(node);
        return;
      }
      for (const p of preds) {
        walk(p, nextAcc);
      }
    };
    walk(milestone.id, []);
  }

  // Baseline buffer: working days between baseline release finish and target release date
  const targetRelease = project.targetReleaseDate;
  const baselineBufferDays =
    baselineMilestoneFinish ? Math.max(0, diffWorkingDays(baselineMilestoneFinish, targetRelease, project.calendar)) : 0;

  let releaseSlipDays = 0;
  let bufferConsumedDays = 0;
  let remainingBufferDays = baselineBufferDays;

  if (forecastMilestoneFinish) {
    const vsTarget = diffWorkingDays(targetRelease, forecastMilestoneFinish, project.calendar);
    if (vsTarget > 0) {
      releaseSlipDays = vsTarget;
      bufferConsumedDays = baselineBufferDays;
      remainingBufferDays = 0;
    } else {
      releaseSlipDays = 0;
      remainingBufferDays = Math.abs(vsTarget);
      bufferConsumedDays = Math.max(0, baselineBufferDays - remainingBufferDays);
    }
  }

  // Primary delayed task delta
  let primaryTaskDelayDays = 0;
  for (const c of constraints) {
    const t = taskMap.get(c.taskId);
    const baseFinish = t?.committedFinish ?? baselinePass.get(c.taskId)?.finish;
    if (baseFinish) {
      const delta = diffWorkingDays(baseFinish, c.earliestFinishDate, project.calendar);
      if (delta > primaryTaskDelayDays) primaryTaskDelayDays = delta;
    }
  }

  const rows: ForecastTaskRow[] = [];
  const unchangedTaskIds: string[] = [];
  const unknownTaskIds: string[] = [];
  const proposedChanges: ForecastResult["proposedChanges"] = [];

  for (const task of ordered) {
    const base = baselinePass.get(task.id)!;
    const fc = forecastPass.get(task.id)!;
    const committedFinish = task.committedFinish ?? base.finish;
    const committedStart = task.plannedStart ?? base.start;
    const workingDaysDelta =
      committedFinish && fc.finish
        ? diffWorkingDays(committedFinish, fc.finish, project.calendar)
        : null;

    const affected = workingDaysDelta !== null && workingDaysDelta !== 0;
    const onCriticalPath = criticalTaskIds.has(task.id);
    const constraint = constraintMap.get(task.id);

    let statusLabel: ForecastTaskRow["statusLabel"] = "unchanged";
    if (task.status === "done") {
      statusLabel = "completed";
    } else if (fc.unknown) {
      statusLabel = "unknown";
      unknownTaskIds.push(task.id);
    } else if (task.isMilestone) {
      if (releaseSlipDays > 0) statusLabel = "at_risk";
      else if (remainingBufferDays === 0) statusLabel = "no_buffer";
      else statusLabel = affected ? "shifted" : "unchanged";
    } else if (affected) {
      statusLabel = releaseSlipDays > 0 && onCriticalPath ? "at_risk" : "shifted";
    }

    if (!affected && !fc.unknown) {
      unchangedTaskIds.push(task.id);
    }

    const reason = constraint
      ? constraint.reason
      : affected
        ? `Depends on shifted predecessor (${workingDaysDelta && workingDaysDelta > 0 ? `+${workingDaysDelta}` : workingDaysDelta} working day${Math.abs(workingDaysDelta ?? 0) === 1 ? "" : "s"})`
        : fc.unknown
          ? "Estimate missing"
          : "Independent track · unchanged";

    rows.push({
      taskId: task.id,
      taskKey: task.taskKey,
      title: task.title,
      ownerId: task.ownerId,
      isMilestone: task.isMilestone,
      committedStart,
      committedFinish,
      forecastStart: fc.start,
      forecastFinish: fc.finish,
      workingDaysDelta,
      affected,
      onCriticalPath,
      statusLabel,
      reason,
    });

    if (affected && fc.finish) {
      const targetOld = task.isMilestone ? targetRelease : committedFinish;
      // For milestone, only propose changing committed date if it slips past target or is explicitly affected
      if (!task.isMilestone || fc.finish > targetRelease) {
        proposedChanges.push({
          taskId: task.id,
          taskKey: task.taskKey,
          title: task.title,
          ownerId: task.ownerId,
          field: "committedFinish",
          oldValue: targetOld,
          newValue: fc.finish,
          reason: constraint ? constraint.reason : "Downstream dependency shift",
        });
      }
    }
  }

  let riskState: ForecastResult["riskState"] = "on_track";
  if (unknownTaskIds.length > 0 && !forecastMilestoneFinish) riskState = "unknown";
  else if (releaseSlipDays > 0) riskState = "at_risk";
  else if (remainingBufferDays === 0) riskState = "no_buffer";

  const headline =
    riskState === "at_risk"
      ? `${project.name} may miss ${formatShortDate(targetRelease, true).split(" ")[0]} by ${releaseSlipDays} working day${releaseSlipDays === 1 ? "" : "s"}.`
      : riskState === "no_buffer"
        ? `${project.name} hits ${formatShortDate(targetRelease, true)} with zero buffer.`
        : riskState === "unknown"
          ? `${project.name} forecast is incomplete — missing estimates.`
          : `${project.name} stays on track for ${formatShortDate(targetRelease, true)}.`;

  const unchangedTitles = rows
    .filter((r) => !r.affected && !r.isMilestone && r.statusLabel !== "unknown")
    .map((r) => r.title.toLowerCase());

  const supportingText =
    forecastMilestoneFinish
      ? `Earliest release is ${formatShortDate(forecastMilestoneFinish, true)}. Buffer consumed: ${bufferConsumedDays} of ${baselineBufferDays} working days.${unchangedTitles.length > 0 ? ` Unchanged: ${unchangedTitles.join(" and ")}.` : ""}`
      : "Missing estimates prevent a definitive release forecast.";

  return {
    projectId: project.id,
    graphVersion: project.graphVersion,
    calendarVersion: project.calendar.version,
    baselineVersion: project.baselineVersion,
    asOfDate,
    isHypothetical,
    targetReleaseDate: targetRelease,
    committedReleaseFinish: baselineMilestoneFinish,
    earliestReleaseFinish: forecastMilestoneFinish,
    baselineBufferDays,
    bufferConsumedDays,
    remainingBufferDays,
    releaseSlipDays,
    primaryTaskDelayDays,
    riskState,
    headline,
    supportingText,
    rows,
    limitingPaths,
    unchangedTaskIds,
    unknownTaskIds,
    proposedChanges,
    computedAt: input.nowIso ?? new Date().toISOString(),
  };
}
