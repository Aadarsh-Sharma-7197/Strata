// @vitest-environment node
import { expect, it } from "vitest";
import { validateRelease } from "../../scripts/preflight.mjs";
const base = {
  STRATA_AI_MODE: "fixture",
  STRATA_VECTOR: "false",
  STRATA_PUSH: "false",
  STRATA_ENV_MODE: "private_dev",
  STRATA_ENABLE_DEV_IDENTITIES: "false",
  STRATA_REQUIRE_VERIFICATION: "true",
};
const fixture = {
  ...base,
  NEXTAUTH_URL: "https://strata.example.invalid",
  NEXT_PUBLIC_APP_URL: "https://strata.example.invalid",
  AUTH_SECRET: "x".repeat(48),
  MONGODB_URI: "mongodb+srv://test.mongodb.net/",
  MONGODB_DB_NAME: "strata_production",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "synthetic",
  EMAIL_PROVIDER: "gmail",
  GMAIL_USER: "test@example.invalid",
  GMAIL_APP_PASSWORD: "x".repeat(16),
  STRATA_AI_MODE: "gemini_free",
  STRATA_VECTOR: "true",
  STRATA_PUSH: "true",
  STRATA_AI_DAILY_GLOBAL_CAP: "20",
  STRATA_AI_DAILY_USER_CAP: "5",
  STRATA_AI_EMBEDDING_DAILY_CAP: "100",
  ...Object.fromEntries(
    "AUTH_GOOGLE_ID AUTH_GOOGLE_SECRET AUTH_GITHUB_ID AUTH_GITHUB_SECRET NEXT_PUBLIC_GOOGLE_CLIENT_ID INNGEST_EVENT_KEY INNGEST_SIGNING_KEY ABLY_API_KEY GEMINI_API_KEY GEMINI_MODEL GEMINI_EMBEDDING_MODEL"
      .split(" ")
      .map((k) => [k, "synthetic"]),
  ),
};
it("requires private defaults, provider configuration and a separate database", () => {
  expect(validateRelease(fixture)).toEqual([]);
  for (const [key, value] of Object.entries({
    UPSTASH_REDIS_REST_URL: "http://invalid.example",
    UPSTASH_REDIS_REST_TOKEN: "",
    AUTH_SECRET: "short",
    AUTH_GOOGLE_ID: "different",
    NEXTAUTH_URL: "http://localhost",
    NEXT_PUBLIC_API_KEY: "unsafe",
    MONGODB_DB_NAME: "strata_dev",
    GMAIL_APP_PASSWORD: "",
    STRATA_ENABLE_DEV_IDENTITIES: "true",
    STRATA_TEST_ISOLATED: "1",
    STRATA_AI_DAILY_GLOBAL_CAP: "0",
    STRATA_PUSH: "false",
    GEMINI_API_KEY: "",
    INNGEST_SIGNING_KEY: "",
  }))
    expect(validateRelease({ ...fixture, [key]: value }).length).toBeGreaterThan(0);
});
it("allows an offline protected preview and rejects production database reuse", () => {
  expect(validateRelease(base, true)).toEqual([]);
  for (const key of [
    "UPSTASH_REDIS_REST_TOKEN",
    "ABLY_API_KEY",
    "GMAIL_APP_PASSWORD",
    "STRATA_AI_MODE",
    "STRATA_PUSH",
  ])
    expect(validateRelease({ ...base, [key]: "live" }, true).length).toBeGreaterThan(0);
  expect(validateRelease(base).length).toBeGreaterThan(0);
  expect(validateRelease(fixture, true).length).toBeGreaterThan(0);
});
