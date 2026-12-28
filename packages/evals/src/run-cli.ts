import { runFixtureEvaluations } from "./index";

const report = await runFixtureEvaluations();
console.log(JSON.stringify(report, null, 2));
if (report.failed > 0) {
  process.exit(1);
}
