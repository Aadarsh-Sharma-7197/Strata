import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { answer } from "../apps/web/src/lib/answers";
import { empty } from "../apps/web/src/lib/team";

async function main() {
  const config = parseEnv(readFileSync(".env.local", "utf8"));
  for (const k of ["GEMINI_MODEL", "GEMINI_API_KEY"]) {
    if (!config[k]) throw Error("missing configuration");
    process.env[k] = config[k];
  }
  const records = [
    { id: "S0", text: "The fictional Lyra launch is scheduled for 2031-04-14.", score: 1 },
  ];
  const time = Date.now();
  const result = await answer(
    empty(),
    "What is the Lyra launch date? Include the exact ISO date.",
    "synthetic-check",
    records,
  );
  console.log(
    "Checked citations",
    result.links.length,
    "date present",
    result.text.includes("2031-04-14"),
  );
  if (!result.links.length || !result.text.includes("2031-04-14"))
    throw Error("citation or date mismatch");
  console.log("Verified Gemini date and source quote in", Date.now() - time, "ms");
}
main().catch((e) => {
  console.error(
    e.message.match(/HTTP \d+|citation or date mismatch|missing configuration/)?.[0] ??
      "provider connection or response error",
  );
  process.exitCode = 1;
});
