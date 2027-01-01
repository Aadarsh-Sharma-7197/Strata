import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const root = "/w/ws-strata-demo";
test("Today separates preview, navigation and approval", async ({ page, baseURL }) => {
  test.skip(process.env.STRATA_TEST_ISOLATED !== "1" || !baseURL?.startsWith("http://127.0.0.1:"));
  test.setTimeout(90000);
  await page.goto(root + "/today");
  const shortcuts = page.locator(".action-strip a");
  await expect(shortcuts).toHaveCount(3);
  for (const link of await page.locator("main a").all()) {
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^\/w\/ws-strata-demo\//);
    expect((await page.request.get(href!)).ok()).toBeTruthy();
  }
  for (const width of [320, 390, 768, 1366, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  const rows = page.locator(".lens-plot button[aria-pressed]");
  const selected = rows.first();
  const preview = page.locator(".lens-preview strong");
  await rows.nth(1).hover();
  await rows.nth(2).focus();
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(preview).toContainText(await selected.locator("span").innerText());
  await page.keyboard.press("Enter");
  await expect(rows.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(preview).toContainText(await rows.nth(2).locator("span").innerText());
  await expect(page).toHaveURL(/\/today$/);
  expect(
    (
      await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".lens-jump").click();
  await expect(page.locator(".lens-preview")).toBeFocused();
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && r.url().includes("/api/")) writes.push(r.url());
  });
  await page.locator(".impact-summary-link a").click();
  await expect(page).toHaveURL(/impact\/sig-gc-api-delay/);
  await expect(page.getByRole("region", { name: "Proposed date changes" })).toBeVisible();
  expect(writes).toEqual([]);
});
