// This gate validates settings only. Provider checks and acceptance tests are separate.
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
export function validateRelease(e, preview = false) {
  const issues = [];
  const requireKeys = (...keys) => {
    for (const key of keys) if (!e[key]?.trim()) issues.push("Missing " + key);
  };
  const expect = (key, value) => {
    if (e[key] !== value) issues.push("Expected " + key + "=" + value);
  };
  expect("STRATA_ENV_MODE", "private_dev");
  expect("STRATA_ENABLE_DEV_IDENTITIES", "false");
  expect("STRATA_REQUIRE_VERIFICATION", "true");
  for (const key of ["STRATA_TEST_ISOLATED", "STRATA_TEST_SMTP_PORT", "STRATA_EMAIL_MODE"])
    if (e[key]) issues.push("Remove " + key);
  for (const key of Object.keys(e))
    if (/^NEXT_PUBLIC_.*(PASSWORD|SECRET|API_KEY|TOKEN|MONGODB_URI)/i.test(key))
      issues.push("Remove public credential " + key);
  if (preview && (e.UPSTASH_REDIS_REST_TOKEN || e.UPSTASH_REDIS_REST_URL))
    issues.push("Keep Redis credentials out of preview");
  if (preview) {
    if (e.MONGODB_DB_NAME === "strata_production")
      issues.push("Preview must use a separate database");
    if (!e.MONGODB_URI) {
      expect("STRATA_AI_MODE", "fixture");
      expect("STRATA_PUSH", "false");
      expect("STRATA_VECTOR", "false");
      for (const key of [
        "AUTH_GOOGLE_SECRET",
        "AUTH_GITHUB_SECRET",
        "GMAIL_APP_PASSWORD",
        "RESEND_API_KEY",
        "ABLY_API_KEY",
        "GEMINI_API_KEY",
        "INNGEST_EVENT_KEY",
        "INNGEST_SIGNING_KEY",
      ])
        if (e[key]) issues.push("Remove live credential from offline preview " + key);
      return issues;
    }
  }
  requireKeys(
    "MONGODB_URI",
    "MONGODB_DB_NAME",
    "NEXT_PUBLIC_APP_URL",
    "NEXTAUTH_URL",
    "AUTH_SECRET",
  );
  if (!/^mongodb\+srv:\/\/[^/]+\.mongodb\.net(?:[/?]|$)/i.test(e.MONGODB_URI || ""))
    issues.push("Expected an Atlas SRV connection");
  if (
    !/^[\w-]{1,63}$/.test(e.MONGODB_DB_NAME || "") ||
    ["strata_dev", "strata_test", "admin", "local", "config"].includes(e.MONGODB_DB_NAME)
  )
    issues.push("Use a dedicated hosted MongoDB database");
  if ((e.AUTH_SECRET?.trim().length || 0) < 32)
    issues.push("AUTH_SECRET must be at least 32 characters");
  const app = e.NEXT_PUBLIC_APP_URL;
  try {
    const url = new URL(app);
    if (
      url.origin !== app ||
      url.protocol !== "https:" ||
      url.hostname === "localhost" ||
      !url.hostname.includes(".")
    )
      throw Error();
  } catch {
    issues.push("Set a canonical HTTPS origin without path or trailing slash");
  }
  if (e.NEXTAUTH_URL !== app) issues.push("NEXTAUTH_URL must equal NEXT_PUBLIC_APP_URL");
  if (
    !preview &&
    e.VERCEL_PROJECT_PRODUCTION_URL &&
    app !== "https://" + e.VERCEL_PROJECT_PRODUCTION_URL
  )
    issues.push("Application origin differs from assigned production URL");
  if (e.EMAIL_PROVIDER === "gmail") {
    requireKeys("GMAIL_USER", "GMAIL_APP_PASSWORD");
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.GMAIL_USER || "") ||
      e.GMAIL_APP_PASSWORD?.replace(/\s/g, "").length !== 16
    )
      issues.push("Gmail requires a valid sender and 16-character app password");
  } else if (e.EMAIL_PROVIDER === "resend") {
    requireKeys("RESEND_API_KEY", "EMAIL_FROM");
    if (/@resend\.dev/i.test(e.EMAIL_FROM || "")) issues.push("Resend test sender is restricted");
  } else issues.push("Set EMAIL_PROVIDER");
  if (preview) return issues;
  requireKeys(
    "AUTH_GOOGLE_ID",
    "AUTH_GOOGLE_SECRET",
    "AUTH_GITHUB_ID",
    "AUTH_GITHUB_SECRET",
    "NEXT_PUBLIC_GOOGLE_CLIENT_ID",
    "INNGEST_EVENT_KEY",
    "INNGEST_SIGNING_KEY",
    "ABLY_API_KEY",
    "UPSTASH_REDIS_REST_TOKEN",
    "UPSTASH_REDIS_REST_URL",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_EMBEDDING_MODEL",
  );
  if (!/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(e.UPSTASH_REDIS_REST_URL || ""))
    issues.push("Expected an HTTPS Upstash Redis REST endpoint");
  if (e.AUTH_GOOGLE_ID !== e.NEXT_PUBLIC_GOOGLE_CLIENT_ID)
    issues.push("Google web client IDs must match");
  expect("STRATA_PUSH", "true");
  expect("STRATA_VECTOR", "true");
  expect("STRATA_AI_MODE", "gemini_free");
  for (const k of [
    "STRATA_AI_DAILY_GLOBAL_CAP",
    "STRATA_AI_DAILY_USER_CAP",
    "STRATA_AI_EMBEDDING_DAILY_CAP",
  ])
    if (!/^[1-9]\d*$/.test(e[k] || "") || !Number.isSafeInteger(Number(e[k])))
      issues.push("Expected positive integer " + k);
  if (Number(e.STRATA_AI_DAILY_USER_CAP) > Number(e.STRATA_AI_DAILY_GLOBAL_CAP))
    issues.push("User cap exceeds global cap");
  return issues;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const build = process.argv.includes("--build");
  if (!build && !process.env.VERCEL && !process.env.CI && existsSync(".env.local"))
    process.loadEnvFile(".env.local");
  const preview = build && process.env.VERCEL_ENV === "preview";
  const issues = validateRelease(process.env, preview);
  for (const issue of issues) console.error(issue);
  console.log(
    (preview ? "Preview" : "Production") +
      " settings " +
      (issues.length ? "blocked" : "valid") +
      " · live verification separate",
  );
  if (issues.length) process.exitCode = 1;
}
