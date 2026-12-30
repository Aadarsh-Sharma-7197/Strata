if (process.env.STRATA_TEST_ISOLATED !== "1") throw Error("Run only with disposable local data");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3193";
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) throw Error("Loopback only");
    const page = await b.newPage({ baseURL });
    const email = Date.now() + "@example.invalid";
    await page.goto("/signup");
    await page.getByPlaceholder("Alex Rivera").fill("Sam Tester");
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill("Local_Test.123");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/confirm", { timeout: 22000 });
    assert.equal((await page.request.get("/api/workspaces")).status(), 401);
    await page.getByRole("button", { name: "Resend verification link" }).click();
    const verify = page.getByRole("link", { name: "Open local verification" });
    await verify.click();
    await page.getByText("Email address verified.").waitFor();
    await page.getByRole("link", { name: "Continue to workspace →" }).click();
    await page.waitForURL("**/onboarding");
    assert.equal((await page.request.get("/api/workspaces")).status(), 200);
    const r = await page.request.post("/api/auth/forgot-password", { data: { email } }),
      res = await r.json();
    const token = new URL(res.devPreviewUrl, page.url()).searchParams.get("token");
    assert(token);
    const param = { data: { token, password: "Replaced.4567" } };
    assert.equal((await page.request.post("/api/auth/reset-password", param)).status(), 200);
    assert.equal((await page.request.get("/api/workspaces")).status(), 401);
    assert(!(await page.request.post("/api/auth/reset-password", param)).ok());
    console.log(
      "PASS verified signup, unverified gate, resend, confirmation, onboarding, reset session revocation and single-use token",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.log("Account confirmation check failed", e.name);
  process.exitCode = 1;
});
