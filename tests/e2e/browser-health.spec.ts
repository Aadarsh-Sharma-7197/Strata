import { test, expect, type Page } from "@playwright/test";

const workspace = "/w/ws-strata-demo";
const project = workspace + "/projects/proj-guest-checkout";
const pages = {
  public: [
    "/",
    "/demo",
    "/tour",
    "/how-it-works",
    "/privacy",
    "/terms",
    "/signin",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/confirm",
    "/onboarding",
    "/app",
    "/invite/expired",
    "/dev/gallery",
  ],
  sample: [
    "",
    "/today",
    "/projects",
    "/docs",
    "/docs/doc-gc-brief",
    "/meetings",
    "/meetings/mtg-gc-sync",
    "/health",
    "/inbox",
    "/settings",
    "/settings/audit",
    "/settings/integrations",
    "/settings/notifications",
    "/settings/usage",
  ].map((path) => workspace + path),
  project: [
    "",
    "/activity",
    "/decisions",
    "/discussion",
    "/impact/sig-gc-api-delay",
    "/plan",
    "/timeline",
    "/work",
    "/work/task-gc-api",
  ].map((path) => project + path),
};

for (const [name, paths] of Object.entries(pages)) {
  test(name + " pages load without browser errors", async ({ page, baseURL }) => {
    test.skip(
      process.env.STRATA_TEST_ISOLATED !== "1" || !baseURL?.startsWith("http://127.0.0.1:"),
      "Local fixtures only",
    );
    test.setTimeout(200000);
    const problems = new Set<string>();
    watch(page, problems);
    for (const path of paths) {
      const response = await page.goto(path);
      if (!response?.ok()) problems.add(path + " HTTP " + response?.status());
      await page.waitForLoadState("load");
      await page.waitForTimeout(450);
      const issue = await page.evaluate(() => {
        if (!document.body.innerText.trim()) return "empty";
        if (document.documentElement.scrollWidth > innerWidth + 1) return "overflow";
        if (document.body.innerText.includes("This page could not be found")) return "not found";
        return "";
      });
      if (issue) problems.add(path + " " + issue);
    }
    expect([...problems]).toEqual([]);
  });
}

function watch(page: Page, problems: Set<string>) {
  const add = (message: string) =>
    problems.add(new URL(page.url()).pathname + " " + message.slice(0, 600));
  page.on("pageerror", (e) => add(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /hydration|didn't match/i.test(m.text()))
    )
      add(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) add(r.status() + " " + new URL(r.url()).pathname);
  });
  page.on("requestfailed", (r) => {
    const reason = r.failure()?.errorText;
    if (reason && reason !== "net::ERR_ABORTED") add(reason + " " + new URL(r.url()).pathname);
  });
}
