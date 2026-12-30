// Checks redirect construction only. Does not open a browser or sign anyone in.
import { request } from "@playwright/test";
import { existsSync } from "node:fs";
if (!process.env.CI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const baseURL = new URL(process.env.NEXT_PUBLIC_APP_URL).origin;
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseURL))
  throw Error("Local origin required");
const context = await request.newContext({ baseURL });
try {
  const options = await (await context.get("/api/auth/options")).json();
  const providers = await (await context.get("/api/auth/providers")).json();
  for (const [id, host] of [
    ["google", "accounts.google.com"],
    ["github", "github.com"],
  ]) {
    if (!options.providers.includes(id) || !providers[id]) {
      console.log(id, "missing provider configuration");
      process.exitCode = 1;
      continue;
    }
    const { csrfToken } = await (await context.get("/api/auth/csrf")).json();
    const response = await context.post("/api/auth/signin/" + id, {
      form: { csrfToken, callbackUrl: baseURL + "/app", json: "true" },
      maxRedirects: 0,
    });
    const url = new URL((await response.json()).url);
    const ok =
      response.ok() &&
      url.origin === "https://" + host &&
      !!url.searchParams.get("client_id") &&
      !!url.searchParams.get("state") &&
      url.searchParams.get("redirect_uri") === baseURL + "/api/auth/callback/" + id;
    console.log(id, ok ? "authorization URL PASS" : "redirect failed");
    if (!ok) process.exitCode = 1;
  }
} catch {
  console.error("OAuth check could not reach the local app or parse its response.");
  process.exitCode = 1;
} finally {
  await context.dispose();
}
