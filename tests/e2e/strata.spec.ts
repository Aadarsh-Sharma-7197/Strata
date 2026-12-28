import { expect, test } from "@playwright/test";

test("landing page renders without horizontal overflow and navigates to demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your team.s work/i })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  await page.getByRole("link", { name: /Explore the launch forecast/i }).click();
  await expect(page).toHaveURL(/\/demo/);
  await expect(page.getByRole("heading", { name: /Can we ship Friday/i })).toBeVisible();
});

test("five-layer review switches layers and Mar 8 / Mar 9 scenarios synchronously", async ({
  page,
}) => {
  await page.goto("/demo");
  await expect(page.getByText("One workday late.")).toBeVisible();

  // Rapidly click four layers and verify last selection owns panel
  await page.getByRole("button", { name: "Brief", exact: true }).click();
  await page.getByRole("button", { name: "Evidence", exact: true }).click();
  await page.getByRole("button", { name: "Work", exact: true }).click();
  await page.getByRole("button", { name: "Decision", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Review the decision/i })).toBeVisible();

  // Switch scenario to Mar 8
  await page.getByRole("button", { name: "Mar 8", exact: true }).click();
  await expect(page.getByText("Yes, with no buffer.")).toBeVisible();
});
