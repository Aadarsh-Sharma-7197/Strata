// Explicit opt-in only. Uses synthetic fixtures and never reads workspace records.
import { existsSync } from "node:fs";
import { generateGeminiEmbedding, generatePlanDraft } from "@strata/ai";
import { answer } from "../apps/web/src/lib/answers";
import { empty } from "../apps/web/src/lib/team";
if (!process.env.CI && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (
  process.env.STRATA_AI_MODE !== "gemini_free" ||
  !process.env.GEMINI_API_KEY ||
  !process.env.GEMINI_MODEL ||
  !process.env.GEMINI_EMBEDDING_MODEL
)
  throw Error("Configure Gemini before running the live check");
const id = "synthetic-verification";
async function verify(name: string, check: () => Promise<boolean>) {
  try {
    if (await check()) {
      console.log(name, "PASS");
      return;
    }
  } catch (e) {
    if (e instanceof Error) console.log(name, e.name, e.message.match(/HTTP \d{3}/)?.[0] ?? "");
  }
  console.log(name, "FAILED");
  process.exitCode = 1;
}
async function run() {
  if (!process.argv.includes("--answer-only"))
    await verify("Plan draft", async () => {
      const draft = await generatePlanDraft({
        userId: id,
        runId: id,
        briefText: "Build the checkout API. After the API is complete, test the checkout API.",
        existingTasks: [],
        sourceRevision: 1,
      });
      const status = draft.warnings.join(" ").match(/HTTP \d{3}/);
      if (status) console.log("Plan provider", status[0]);
      return (
        draft.mode === "gemini_free" &&
        !draft.isFixtureReplay &&
        draft.tasks.length >= 2 &&
        draft.tasks.some((t) =>
          t.predecessorTempKeys.some((k) =>
            draft.tasks.some((other) => other.tempKey === k && other !== t),
          ),
        )
      );
    });
  await verify("Source-checked assistant", async () => {
    const result = await answer(empty(), "Who owns the checkout API?", id, [
      { id: "sample", text: "Casey owns the checkout API.", score: 1 },
    ]);
    console.log("Validated citations", result.links.length);
    return result.links.length > 0 && result.text.includes("Casey");
  });
  if (!process.argv.includes("--answer-only"))
    await verify("768-dimensional embedding", async () => {
      const result = await generateGeminiEmbedding("A sample checkout handoff");
      return result?.dimensions === 768 && result.vector.some((x) => x !== 0);
    });
}
void run();
