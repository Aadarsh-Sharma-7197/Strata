import { readFileSync } from "node:fs";
import { audioType, transcribe } from "../apps/web/src/lib/meeting-audio";
process.loadEnvFile(".env.local");
const bytes = readFileSync("test-results/synthetic-meeting.wav");
if (audioType(bytes) !== "audio/wav" || !process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL)
  throw Error("Missing test setup");
try {
  const text = await transcribe(bytes, "audio/wav");
  if (!/Friday/i.test(text) || !/launch/i.test(text) || !/speaker 1/i.test(text)) throw Error();
  console.log("Synthetic speech transcription and speaker structure PASS");
} catch {
  console.error("Synthetic transcription failed");
  process.exitCode = 1;
}
