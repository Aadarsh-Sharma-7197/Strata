// Read presence only. No connection or configuration changes.
import { existsSync } from "node:fs";
if (!process.env.VERCEL && !process.env.CI && existsSync(".env.local"))
  process.loadEnvFile(".env.local");
const env = process.env;
const checks = [
  ["MongoDB", ["MONGODB_URI", "MONGODB_DB_NAME"]],
  ["Sessions and origin", ["AUTH_SECRET", "NEXT_PUBLIC_APP_URL"]],
  ["Account emails", ["RESEND_API_KEY", "EMAIL_FROM"]],
  ["Google sign-in", ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"]],
  ["GitHub sign-in", ["AUTH_GITHUB_ID", "AUTH_GITHUB_SECRET"]],
  ["Google imports", ["NEXT_PUBLIC_GOOGLE_CLIENT_ID"]],
  ["Scheduled reminders and public commit sync", ["INNGEST_EVENT_KEY", "INNGEST_SIGNING_KEY"]],
  ["Ably push", ["ABLY_API_KEY"]],
  ["Gemini", ["GEMINI_API_KEY", "GEMINI_MODEL"]],
  ["Gemini vectors", ["GEMINI_EMBEDDING_MODEL"]],
];
let blocked = false;
for (const [i, [name, fields]] of checks.entries()) {
  const missing = fields.filter((k) => !env[k]?.trim());
  console.log(
    name,
    missing.length ? "missing " + missing.join(", ") : "values present, unverified",
  );
  if (i < 3 && missing.length) blocked = true;
}
if (
  !env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ||
  env.STRATA_ENABLE_DEV_IDENTITIES !== "false" ||
  env.STRATA_ENV_MODE !== "private_dev" ||
  env.STRATA_TEST_ISOLATED ||
  env.STRATA_EMAIL_MODE === "preview" ||
  env.AUTH_SECRET?.length < 32
) {
  console.warn(
    "Hosted check needs HTTPS, a long session secret, private_dev, no test mode and STRATA_ENABLE_DEV_IDENTITIES=false.",
  );
  blocked = true;
}
if (blocked) process.exitCode = 1;
