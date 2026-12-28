import { test, expect } from "@playwright/test";

test("the public layer tour advances, loops, and respects manual selection", async ({ page }) => {
  await page.goto("/demo");
  const layers = page.locator(".layer-keys");
  await layers.scrollIntoViewIfNeeded();
  const selected = layers.locator("[aria-pressed=true]");
  await expect(selected).toHaveText("Decision", { timeout: 9000 });
  await expect(selected).toHaveText("Brief", { timeout: 7500 });
  await layers.getByText("Work", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Play tour/ })).toBeVisible();
  await expect(selected).toHaveText("Work");
});

test("the launch city plays automatically and can be paused", async ({ page }) => {
  await page.goto("/");
  const city = page.locator(".launch-city");
  await city.scrollIntoViewIfNeeded();
  await expect(city.locator("[aria-pressed=true]")).toHaveText("Docs", { timeout: 8000 });
  await city.getByRole("button", { name: "Pause" }).click();
  await expect(city).toHaveAttribute("data-still", "true");
  await city.getByRole("button", { name: "Play" }).click();
  await expect(city).toHaveAttribute("data-still", "false");
});

test("auth illustrations are independent of forms and respect motion settings", async ({
  page,
}) => {
  for (const [route, selector] of [
    ["signin", ".orbit-run"],
    ["signup", ".turn-tile"],
  ] as const) {
    await page.goto("/" + route);
    const poster = page.locator(".auth-poster");
    await expect(poster.locator(selector).first()).toBeAttached();
    await expect(page.locator("form").first()).toBeVisible();
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      await poster.getByRole("button", { name: "Pause illustration" }).click();
      await expect(poster).toHaveAttribute("data-still", "true");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(poster.locator(selector).first()).toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});

test("all eight real product previews load and returning to the board restores its layout", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#preview");
  const preview = page.locator(".preview-frame"),
    buttons = preview.getByRole("button");
  await expect(buttons).toHaveCount(8);
  await page.evaluate(() => document.fonts.ready);
  let baseline: Buffer | undefined;
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 1]) {
    await buttons.nth(i).click();
    const shot = preview.locator(".tour-shot img");
    await expect(shot).toHaveAttribute("src", "/tour/" + i + ".png");
    await shot.evaluate((img) => (img as HTMLImageElement).decode());
    if (i === 1) {
      const current = await shot.screenshot({ animations: "disabled" });
      if (baseline) expect(current.equals(baseline)).toBe(true);
      baseline = current;
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width + 1,
  );
});
test("account recovery gives an actionable error without email delivery", async ({ page }) => {
  test.skip(process.env.STRATA_TEST_ISOLATED !== "1");
  await page.goto("/forgot-password");
  await page.locator("input[type=email]").fill("test@example.invalid");
  await page.locator("input[type=email]").press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "unavailable" })).toBeVisible();
});
