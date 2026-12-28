import { computeForecast, formatShortDate } from "@strata/domain";
import { buildSeedDataset, GUEST_CHECKOUT_PROJECT_ID } from "@strata/fixtures";
import { DateLab } from "./date-lab";
export function ForecastLab() {
  const seed = buildSeedDataset(false);
  const project = seed.projects.find((p) => p.id === GUEST_CHECKOUT_PROJECT_ID)!;
  const tasks = seed.tasks.filter((t) => t.projectId === GUEST_CHECKOUT_PROJECT_ID);
  const edges = seed.dependencies.filter((d) => d.projectId === GUEST_CHECKOUT_PROJECT_ID);

  // Genuine server-side calculations via @strata/domain (no hardcoded dates!)

  const options = [3, 4, 5, 8, 9, 10, 11, 12].map((day) => {
    const result = computeForecast({
      project,
      tasks,
      edges,
      constraints: [
        {
          taskId: "task-gc-api",
          earliestFinishDate: "2027-03-" + String(day).padStart(2, "0"),
          reason: "What if",
        },
      ],
      asOfDate: "2027-03-02",
      isHypothetical: true,
    });
    return {
      day,
      late: result.releaseSlipDays,
      remaining: result.remainingBufferDays,
      dates: ["api", "ui", "qa"]
        .map((key) =>
          formatShortDate(
            result.rows.find((row) => row.taskId === "task-gc-" + key)?.forecastFinish ?? null,
            true,
          ),
        )
        .concat(formatShortDate(result.earliestReleaseFinish, true)),
    };
  });
  return <DateLab options={options} />;
}
