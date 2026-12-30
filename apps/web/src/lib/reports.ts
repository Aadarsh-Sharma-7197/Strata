import { tracked } from "./run-ledger";
import { digest } from "./insights";
import type { Data } from "./team";
import { getMongoDb } from "@strata/db";
import { aiBudget } from "./usage";
import { answer } from "./answers";
export async function snapshot(workspace: string, data: Data, actor: string, day: string) {
  const db = await getMongoDb(),
    reports = db.collection<{
      _id: string;
      workspace: string;
      day: string;
      metrics: string[];
      sources: { id: string; text: string }[];
      actor: string;
      summary: string;
    }>("weekly_reports");
  const key = workspace + "/" + day;
  if (await reports.findOne({ _id: key })) return "Today's snapshot already exists.";
  const report = digest(data, Date.now());
  let summary = "";
  const setting = await db.collection("workspaces").findOne({ id: workspace, weeklyAI: true });
  if (
    setting &&
    process.env.STRATA_ENV_MODE !== "public_demo" &&
    report.sources.length &&
    process.env.STRATA_AI_MODE === "gemini_free" &&
    process.env.GEMINI_API_KEY &&
    process.env.GEMINI_MODEL
  ) {
    try {
      const res = await tracked(
        workspace,
        actor,
        "Weekly AI summary",
        async () => {
          if (!(await aiBudget(setting.ownerId)))
            throw Object.assign(Error("Summary quota"), { status: 429 });
          return answer(
            data,
            "Summarize this week's progress, risks and next steps. " + report.metrics.join(", "),
            setting.ownerId,
            report.sources.map((s) => ({ id: s.id, text: s.text.slice(0, 750), score: 1 })),
          );
        },
        { consent: true, version: data.version },
      );
      if (res.links.length) summary = res.text;
    } catch {
      /* always preserve the factual snapshot */
    }
  }
  await reports.updateOne(
    { _id: key },
    { $setOnInsert: { workspace, day, actor, ...report, summary } },
    { upsert: true },
  );
  return summary
    ? "Saved with a source-checked summary."
    : "Saved the activity and counts without a generated summary.";
}
