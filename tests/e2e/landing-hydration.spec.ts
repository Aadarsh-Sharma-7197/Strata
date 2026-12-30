import { expect, test } from "@playwright/test";

test("landing hydrates with a different client year and delayed page script", async ({ page }) => {
  const issues: string[] = [];
  page.on("console", (message) => {
    if (/hydrat|didn't match|server rendered html/i.test(message.text()))
      issues.push(message.text());
  });
  page.on("pageerror", (error) => issues.push(error.message));
  await page.clock.setFixedTime(new Date("2038-01-01T00:00:00Z"));
  await page.route("**/chunks/app/page*.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  const response = await page.goto("/");
  const html = await response!.text();
  const year = html.match(/©\s*(?:<!-- -->)?(\d{4})/)?.[1];
  expect(year).toBeTruthy();
  const city = page.locator(".launch-city");
  await expect(city).toHaveAttribute("data-still", "false");
  await city.getByRole("button", { name: "Pause" }).click();
  await expect(city).toHaveAttribute("data-still", "true");
  await expect(page.locator(".footer-base")).toContainText(year!);
  expect(issues).toEqual([]);
});
