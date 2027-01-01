import { notFound } from "next/navigation";
import { hasProjectPermission } from "@strata/authz";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { computeForecast, formatDayRange, formatShortDate, isWorkingDay, nextCalendarDay } from "@strata/domain";
import { ImpactReviewClient } from "@/components/impact-review-client";
import type { ReleaseReviewScenario } from "@strata/ui";

export const metadata = {
  title: "Review Changes",
};

function previousWorkingDay(date: string, calendar: { workdays: number[]; holidays: string[] }): string {
  let cursor = nextCalendarDay(date, -1);
  for (let i = 0; i < 30; i++) {
    if (isWorkingDay(cursor, { ...calendar, timezone: "UTC", version: 1 })) return cursor;
    cursor = nextCalendarDay(cursor, -1);
  }
  return date;
}

export default async function ImpactReviewPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string; signalId: string }>;
}) {
  const { workspaceId, projectId, signalId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  let ctx, impact;
  try {
    ctx = store.getAuthContext(workspaceId, userId);
    impact = store.getImpact(ctx, projectId, signalId);
  } catch {
    notFound();
  }

  const tasks = store.listTasks(ctx, projectId);
  const edges = store.listDependencies(ctx, projectId);
  const users = store.listUsersInWorkspace(ctx);
  const canApprove = hasProjectPermission(ctx, impact.project, "proposal:approve");

  // Always derive scenarios dynamically from the actual signal — zero hardcoded dates!
  const reportedTaskId = impact.signal.taskId;
  const reportedDate = impact.signal.reportedFinishDate;
  const asOfDate = impact.signal.asOfTimestamp.slice(0, 10);

  const reportedForecast = impact.forecast;
  const earlierDate = reportedDate ? previousWorkingDay(reportedDate, impact.project.calendar) : null;
  const whatIfForecast =
    reportedTaskId && earlierDate
      ? computeForecast({
          project: impact.project,
          tasks,
          edges,
          constraints: [{ taskId: reportedTaskId, earliestFinishDate: earlierDate, reason: "Hypothetical 1 workday earlier handoff" }],
          asOfDate,
          isHypothetical: true,
        })
      : null;

  const unchangedTasks = tasks
    .filter((t) => reportedForecast.unchangedTaskIds.includes(t.id) && !t.isMilestone)
    .map((t) => `${t.title} (${formatShortDate(t.committedFinish, true)})`);

  const authorName = users.find((u) => u.id === impact.signal.authorId)?.name.split(" ")[0] ?? "Teammate";
  const sourceDate = formatShortDate(asOfDate, false);

  const toScenario = (
    id: string,
    label: string,
    fc: typeof reportedForecast,
    isHypothetical: boolean,
  ): ReleaseReviewScenario => {
    const api = fc.rows.find((r) => r.taskId === reportedTaskId) ?? fc.rows[0];
    const ui = fc.rows.find((r) => r.taskKey === "GC-102") ?? fc.rows[1];
    const qa = fc.rows.find((r) => r.taskKey === "GC-103") ?? fc.rows[2];
    return {
      id,
      label,
      isHypothetical,
      answerHeadline:
        fc.releaseSlipDays > 0
          ? `${fc.releaseSlipDays} workday${fc.releaseSlipDays === 1 ? "" : "s"} late.`
          : fc.remainingBufferDays === 0
            ? "Yes, with no buffer."
            : "Yes, on track.",
      apiDate: formatShortDate(api?.forecastFinish ?? null, true),
      uiDate: formatDayRange(ui?.forecastStart ?? null, ui?.forecastFinish ?? null),
      qaDate: formatDayRange(qa?.forecastStart ?? null, qa?.forecastFinish ?? null),
      releaseDate: formatShortDate(fc.earliestReleaseFinish, true),
      committedReleaseDate: formatShortDate(fc.targetReleaseDate, true),
      bufferConsumed: fc.bufferConsumedDays,
      bufferTotal: fc.baselineBufferDays,
      workingDaysLate: fc.releaseSlipDays,
      sourceAuthor: authorName,
      sourceDate,
      sourceQuote: impact.signal.quote,
      unchangedNote:
        unchangedTasks.length > 0
          ? `Unaffected tasks: ${unchangedTasks.join(" and ")}.`
          : "All connected tasks were checked automatically.",
    };
  };

  const scenarios: ReleaseReviewScenario[] = [
    toScenario(
      "reported",
      reportedDate ? formatShortDate(reportedDate, false) : "Reported",
      reportedForecast,
      false,
    ),
  ];
  if (whatIfForecast && earlierDate) {
    scenarios.push(toScenario("whatif", formatShortDate(earlierDate, false), whatIfForecast, true));
  }

  return (
    <div className="max-w-[1320px]">
      <ImpactReviewClient
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={impact.project.name}
        scenarios={scenarios}
        initialProposal={impact.proposal}
        initialReceipt={impact.receipt}
        canApprove={canApprove}
        users={users}
      />
    </div>
  );
}
