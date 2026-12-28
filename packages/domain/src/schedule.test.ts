import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  classifyMessageSignal,
  computeForecast,
  detectCycleWithNewEdge,
  diffWorkingDays,
  evaluateDeadlineReminder,
} from "@strata/domain";
import {
  buildSeedDataset,
  GUEST_CHECKOUT_CALENDAR,
  GUEST_CHECKOUT_PROJECT_ID,
  MINA_DELAY_MESSAGE,
} from "@strata/fixtures";

describe("Pure TS scheduling engine — Guest Checkout March 2027", () => {
  const seed = buildSeedDataset(false);
  const project = seed.projects.find((p) => p.id === GUEST_CHECKOUT_PROJECT_ID)!;
  const tasks = seed.tasks.filter((t) => t.projectId === GUEST_CHECKOUT_PROJECT_ID);
  const edges = seed.dependencies.filter((d) => d.projectId === GUEST_CHECKOUT_PROJECT_ID);

  it("reproduces the baseline (API Wed Mar 3 -> Release Tue Mar 9, 3d buffer)", () => {
    const res = computeForecast({
      project,
      tasks,
      edges,
      constraints: [],
      asOfDate: "2027-03-01",
    });
    expect(res.committedReleaseFinish).toBe("2027-03-09");
    expect(res.earliestReleaseFinish).toBe("2027-03-09");
    expect(res.baselineBufferDays).toBe(3);
    expect(res.remainingBufferDays).toBe(3);
    expect(res.releaseSlipDays).toBe(0);
    expect(res.riskState).toBe("on_track");
  });

  it("reproduces the exact reported Mar 9 slip (4d delay, 3d absorbed, 1d late -> Mon Mar 15)", () => {
    const res = computeForecast({
      project,
      tasks,
      edges,
      constraints: [{ taskId: "task-gc-api", earliestFinishDate: "2027-03-09", reason: "Partner sandbox down" }],
      asOfDate: "2027-03-02",
    });

    const row = (id: string) => res.rows.find((r) => r.taskId === id)!;
    expect(row("task-gc-api").forecastFinish).toBe("2027-03-09");
    expect(row("task-gc-ui").forecastStart).toBe("2027-03-10");
    expect(row("task-gc-ui").forecastFinish).toBe("2027-03-11");
    expect(row("task-gc-qa").forecastStart).toBe("2027-03-12");
    expect(row("task-gc-qa").forecastFinish).toBe("2027-03-15");
    expect(row("task-gc-copy").forecastFinish).toBe("2027-03-05");
    expect(row("task-gc-copy").affected).toBe(false);
    expect(row("task-gc-rollback").forecastFinish).toBe("2027-03-09");
    expect(row("task-gc-rollback").affected).toBe(false);

    expect(res.earliestReleaseFinish).toBe("2027-03-15");
    expect(res.primaryTaskDelayDays).toBe(4);
    expect(res.bufferConsumedDays).toBe(3);
    expect(res.releaseSlipDays).toBe(1);
    expect(res.riskState).toBe("at_risk");
    expect(res.proposedChanges.length).toBe(4);
  });

  it("reproduces the hypothetical Mar 8 handoff (UI Mar 9-10, QA Mar 11-12, 0 buffer)", () => {
    const res = computeForecast({
      project,
      tasks,
      edges,
      constraints: [{ taskId: "task-gc-api", earliestFinishDate: "2027-03-08", reason: "What if" }],
      asOfDate: "2027-03-02",
      isHypothetical: true,
    });
    const row = (id: string) => res.rows.find((r) => r.taskId === id)!;
    expect(row("task-gc-ui").forecastStart).toBe("2027-03-09");
    expect(row("task-gc-ui").forecastFinish).toBe("2027-03-10");
    expect(row("task-gc-qa").forecastStart).toBe("2027-03-11");
    expect(row("task-gc-qa").forecastFinish).toBe("2027-03-12");
    expect(res.earliestReleaseFinish).toBe("2027-03-12");
    expect(res.remainingBufferDays).toBe(0);
    expect(res.releaseSlipDays).toBe(0);
    expect(res.riskState).toBe("no_buffer");
  });

  it("absorbs a 2-working-day slip completely inside buffer", () => {
    const res = computeForecast({
      project,
      tasks,
      edges,
      constraints: [{ taskId: "task-gc-api", earliestFinishDate: "2027-03-05", reason: "2d slip" }],
      asOfDate: "2027-03-02",
    });
    expect(res.earliestReleaseFinish).toBe("2027-03-11");
    expect(res.bufferConsumedDays).toBe(2);
    expect(res.remainingBufferDays).toBe(1);
    expect(res.releaseSlipDays).toBe(0);
    expect(res.riskState).toBe("on_track");
  });

  it("never accumulates repeated identical delay reports", () => {
    const c = { taskId: "task-gc-api", earliestFinishDate: "2027-03-09", reason: "Duplicate" };
    const res = computeForecast({ project, tasks, edges, constraints: [c, c], asOfDate: "2027-03-02" });
    expect(res.earliestReleaseFinish).toBe("2027-03-15");
  });

  it("detects cycles and self-links", () => {
    const self = detectCycleWithNewEdge(edges, "task-gc-api", "task-gc-api");
    expect(self.hasCycle).toBe(true);
    const rev = detectCycleWithNewEdge(edges, "task-gc-qa", "task-gc-api");
    expect(rev.hasCycle).toBe(true);
    expect(rev.cyclePath.length).toBeGreaterThanOrEqual(3);
  });

  it("handles working-day diff across weekends and holidays", () => {
    expect(diffWorkingDays("2027-03-05", "2027-03-08", GUEST_CHECKOUT_CALENDAR)).toBe(1);
    const calWithHoliday = { ...GUEST_CHECKOUT_CALENDAR, holidays: ["2027-03-08"] };
    expect(diffWorkingDays("2027-03-05", "2027-03-09", calWithHoliday)).toBe(1);
  });

  it("classifies Mina report, hypothetical, correction, vague, and ambiguous messages", () => {
    const r1 = classifyMessageSignal(MINA_DELAY_MESSAGE, tasks, "task-gc-api", "2027-03-02");
    expect(r1.intent).toBe("delay_report");
    expect(r1.reportedFinishDate).toBe("2027-03-09");

    const r2 = classifyMessageSignal("If the API slips to Tuesday, what breaks?", tasks, "task-gc-api", "2027-03-02");
    expect(r2.intent).toBe("hypothetical");

    const r3 = classifyMessageSignal("The API is fine, it's the analytics endpoint", tasks, "task-gc-api", "2027-03-02");
    expect(r3.intent).toBe("correction");

    const r4 = classifyMessageSignal("API is late", tasks, "task-gc-api", "2027-03-02");
    expect(r4.reportedFinishDate).toBeNull();
    expect(r4.needsClarification).toBe(true);

    const r5 = classifyMessageSignal("The endpoint is down", tasks, null, "2027-03-02");
    expect(r5.intent).toBe("ambiguous");
  });

  it("respects quiet hours in deadline reminders", () => {
    const quiet = evaluateDeadlineReminder({
      taskId: "t1",
      taskVersion: 1,
      taskDone: false,
      dueDate: "2027-03-03",
      asOfDate: "2027-03-02",
      localTimeHHMM: "22:30",
      calendar: GUEST_CHECKOUT_CALENDAR,
      pref: {
        userId: "u1",
        workspaceId: "w1",
        timezone: "America/New_York",
        quietHoursStart: "21:00",
        quietHoursEnd: "08:00",
        enableRiskAlerts: true,
        enableDeadlineReminders: true,
        enableMentions: true,
        enableWeeklyDigest: false,
        updatedAt: "2027-03-01T00:00:00Z",
      },
    });
    expect(quiet.reminderType).toBe("upcoming");
    expect(quiet.suppressedByQuietHours).toBe(true);
    expect(quiet.shouldRemind).toBe(false);
  });

  it("property: schedule engine is deterministic and idempotent for random future API handoffs", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 20 }), (day) => {
        const date = `2027-03-${String(day).padStart(2, "0")}`;
        const a = computeForecast({
          project,
          tasks,
          edges,
          constraints: [{ taskId: "task-gc-api", earliestFinishDate: date, reason: "prop" }],
          asOfDate: "2027-03-02",
          nowIso: "2027-03-02T00:00:00Z",
        });
        const b = computeForecast({
          project,
          tasks,
          edges,
          constraints: [{ taskId: "task-gc-api", earliestFinishDate: date, reason: "prop" }],
          asOfDate: "2027-03-02",
          nowIso: "2027-03-02T00:00:00Z",
        });
        return (
          a.earliestReleaseFinish === b.earliestReleaseFinish &&
          a.releaseSlipDays === b.releaseSlipDays &&
          a.bufferConsumedDays >= 0 &&
          a.bufferConsumedDays <= a.baselineBufferDays
        );
      }),
    );
  });
});
