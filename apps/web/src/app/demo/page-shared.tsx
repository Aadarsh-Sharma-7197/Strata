import { computeForecast, formatDayRange, formatShortDate } from "@strata/domain";
import {
  buildSeedDataset,
  DEMO_WORKSPACE_ID,
  GUEST_CHECKOUT_PROJECT_ID,
  MINA_DELAY_MESSAGE,
} from "@strata/fixtures";
import { DemoReviewClient } from "@/components/demo-review-client";
import type { ReleaseReviewScenario } from "@strata/ui";

export function ExampleReview({platform=false}:{platform?:boolean}) {
  const seed = buildSeedDataset(false);
  const project = seed.projects.find((p) => p.id === GUEST_CHECKOUT_PROJECT_ID)!;
  const tasks = seed.tasks.filter((t) => t.projectId === GUEST_CHECKOUT_PROJECT_ID);
  const edges = seed.dependencies.filter((d) => d.projectId === GUEST_CHECKOUT_PROJECT_ID);

  // Genuine server-side calculations via @strata/domain (no hardcoded dates!)
  const mar9 = computeForecast({
    project,
    tasks,
    edges,
    constraints: [
      {
        taskId: "task-gc-api",
        earliestFinishDate: "2027-03-09",
        reason: "Partner sandbox unavailable",
      },
    ],
    asOfDate: "2027-03-02",
    isHypothetical: false,
  });

  const mar8 = computeForecast({
    project,
    tasks,
    edges,
    constraints: [
      {
        taskId: "task-gc-api",
        earliestFinishDate: "2027-03-08",
        reason: "Hypothetical earlier handoff",
      },
    ],
    asOfDate: "2027-03-02",
    isHypothetical: true,
  });

  const toScenario = (
    id: string,
    label: string,
    fc: typeof mar9,
    isHypothetical: boolean,
  ): ReleaseReviewScenario => {
    const api = fc.rows.find((r) => r.taskId === "task-gc-api");
    const ui = fc.rows.find((r) => r.taskId === "task-gc-ui");
    const qa = fc.rows.find((r) => r.taskId === "task-gc-qa");
    return {
      id,
      label,
      isHypothetical,
      answerHeadline:
        fc.releaseSlipDays > 0
          ? `${fc.releaseSlipDays === 1 ? "One" : fc.releaseSlipDays} workday${fc.releaseSlipDays === 1 ? "" : "s"} late.`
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
      sourceAuthor: "Mina",
      sourceDate: "Mar 2",
      sourceQuote: MINA_DELAY_MESSAGE,
      unchangedNote:
        "Marketing copy (Fri Mar 5) and rollback notes (Tue Mar 9) are independent release gates.",
    };
  };

  const scenarios: ReleaseReviewScenario[] = [
    toScenario("reported", "Mar 9", mar9, false),
    toScenario("whatif", "Mar 8", mar8, true),
  ];

  return (
    <DemoReviewClient platform={platform}
      scenarios={scenarios}
      reviewHref={`/w/${DEMO_WORKSPACE_ID}/projects/${GUEST_CHECKOUT_PROJECT_ID}/impact/sig-gc-api-delay`}
      sourceHref={`/w/${DEMO_WORKSPACE_ID}/projects/${GUEST_CHECKOUT_PROJECT_ID}/discussion`}
    />
  );
}
