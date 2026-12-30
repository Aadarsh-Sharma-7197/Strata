import { test, expect } from "@playwright/test";

test("launch keys cycle, pin a milestone, and resume", async ({ page }) => {
  await page.goto("/#timeline");
  const pad = page.locator("#timeline");
  const keys = pad.getByRole("button").and(page.locator("g"));
  await expect(keys).toHaveCount(16);
  await page.mouse.move(1, 1);
  const active = pad.locator('[aria-pressed="true"]');
  const first = await active.getAttribute("aria-label");
  await expect(active).not.toHaveAttribute("aria-label", first!, { timeout: 6000 });
  const release = pad.getByRole("button", { name: /Release, March/ });
  await release.click();
  await expect(pad.locator(".pad-detail")).toContainText("Monday");
  await expect(pad).toHaveAttribute("data-still", "true");
  await page.mouse.move(1, 1);
  await pad.getByRole("button", { name: "Play timeline" }).click();
  await expect(pad).toHaveAttribute("data-still", "false");
  await expect(release).toHaveAttribute("aria-pressed", "false", { timeout: 6000 });
});

test("footer links resolve and keyboard controls work with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#timeline");
  const pad = page.locator("#timeline");
  await expect(pad.getByRole("button", { name: "Pause timeline" })).toHaveCount(0);
  await pad.getByRole("button", { name: /API, March 02/ }).press("Enter");
  await expect(pad.locator(".pad-detail")).toContainText("sandbox");
  const footer = page.locator(".launch-footer");
  await expect(footer.getByRole("navigation")).toHaveCount(4);
  expect(
    await footer
      .locator('a[href^="#"]')
      .evaluateAll((links) => links.every((a) => document.querySelector(a.getAttribute("href")!))),
  ).toBe(true);
  await footer.getByText("Back to top").click();
  await expect(page.locator("#overview")).toBeInViewport();
});
