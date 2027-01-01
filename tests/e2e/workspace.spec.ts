import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("a team can join, assign, discuss, approve and recover their work", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(
    process.env.STRATA_TEST_ISOLATED !== "1" || !baseURL?.startsWith("http://127.0.0.1:"),
    "Only creates accounts on a disposable local database",
  );
  test.setTimeout(110000);
  const id = Date.now() + "-" + info.project.name;
  const email = id + "@example.invalid",
    other = "peer" + email,
    pw = "Local." + id;
  const failures: string[] = [];
  const monitor = (p: Page) => {
    p.on("pageerror", (e) => failures.push(new URL(p.url()).pathname + " " + e.message));
    p.on("console", (m) => {
      if (m.type() === "error")
        failures.push(new URL(p.url()).pathname + " " + m.text().slice(0, 500));
    });
  };
  monitor(page);
  const screenshot = async (name: string) => {
    if (process.env.STRATA_CAPTURE) {
      await page.waitForTimeout(850);
      const dir = process.env.STRATA_CAPTURE === "studio" ? "test-results/clarity-studio/" : "docs/review/";
      await page.mouse.move(0,0);
      await page.screenshot({ path: dir + name + "-" + info.project.name + ".png" });
    }
  };
  const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
  const click = async (name: string) => button(page, name).first().click();
  const box = page.locator("dialog");
  const submit = async (name: string) => box.getByRole("button", { name, exact: true }).click();
  async function nav(label: string, p = page) {
    // The streamed fallback has no navigation. Wait for hydration before choosing the layout.
    await expect(p.getByLabel("Switch workspace")).toBeEnabled();
    const menu = button(p, "Workspace menu");
    if (await menu.isVisible() && await menu.getAttribute("aria-expanded") !== "true")
      await menu.click();
    await p
      .locator("aside nav")
      .getByRole("button", { name: new RegExp("^" + label) })
      .click();
  }
  async function register(p: Page, address: string, name: string) {
    await p.getByPlaceholder("Alex Rivera").fill(name);
    await p.locator("input[type=email]").fill(address);
    await p.locator("input[type=password]").fill(pw);
    await button(p, "Create account").click();
  }
  if (info.project.name === "tablet-768")
    await page.addInitScript(() => {
      if (location.pathname.startsWith("/app/w/")) {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Storage disabled", "SecurityError");
          },
        });
      }
    });
  await page.goto("/");
  await page.waitForTimeout(950);
  await screenshot("after-home");
  await page.getByRole("link", { name: /Explore interactive demo/ }).click();
  await click("Step 5 See what’s at risk");
  await expect(page.getByText("Marketing copy is unaffected.")).toBeVisible();
  await click("Replay");
  await page
    .getByRole("link", { name: /Get started free/ })
    .first()
    .click();
  await screenshot("after-signup");
  await register(page, email, "Alex River");
  await page.waitForURL("**/onboarding");
  await click("Continue →");
  await page.getByLabel("Workspace name").fill("North Design Studio");
  await click("Create workspace →");
  await page.getByPlaceholder("teammate@company.com").fill(other);
  await click("Get link");
  const invite = await page.getByLabel("Invitation link").inputValue();
  await click("Continue →");
  await expect(page.getByPlaceholder("Q1 Launch")).toBeVisible();
  await page.reload();
  await page.getByPlaceholder("Q1 Launch").fill("Website");
  await click("Create project →");
  await expect(button(page,"Start guided tour →")).toBeVisible();
  if(info.project.name==="desktop-1440"){
    await click("Start guided tour →");
    await expect(page.getByRole("dialog",{name:"Interactive workspace tour"})).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-workspace-tour] button:focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.getByText("Welcome, Alex.")).toBeVisible();
    await expect(page.locator("[data-workspace-tour]")).toHaveCount(0);
  }else await click("Enter workspace →");
  await page.waitForURL("**/app/w/*");
  const home = page.url();
  const peer = await browser.newPage();
  monitor(peer);
  await peer.goto(invite);
  await peer.getByRole("link", { name: "Create account" }).click();
  await register(peer, other, "Mina Young");
  await button(peer, "Accept invitation").click();
  await peer.waitForURL("**/app/w/*");
  await page.reload();
  await expect(page.getByText("Welcome, Alex.")).toBeVisible();
  await screenshot("after-workspace");
  await click("Take a tour");
  await expect(page.getByText("Switch or create workspaces")).toBeVisible();
  await expect(button(page,"Next")).toHaveCSS("background-color","rgb(19, 37, 28)");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Organized around what you do")).toBeVisible();
  await page.keyboard.press("Escape");
  await click("Dismiss");
  for (const [name, date] of [
    ["Backend API", "2027-03-08"],
    ["Run tests", "2027-03-09"],
  ] as const) {
    await click("Create task");
    await box.getByLabel("Task name").fill(name);
    await box.getByLabel("Due date").fill(date);
    if (name === "Run tests") {
      await box.locator("summary").click();
      await box.getByRole("checkbox", { name: "Backend API" }).check();
    } else await box.getByLabel("Owner").selectOption({ label: "Mina Young" });
    await submit("Create task");
    await expect(box).not.toBeVisible();
  }
  await nav("Projects");
  const graph = page.getByRole("region", { name: "Dependency graph" });
  const connectors = graph.locator("svg[aria-hidden] > path[marker-end]");
  const node = (name: RegExp) => graph.getByRole("button", { name });
  await expect(connectors).toHaveCount(1);
  await expect(node(/Run tests, Waiting, depends on Backend API/)).toBeVisible();
  await node(/Backend API,/).click();
  await expect(graph).toContainText("1 downstream");
  await graph.getByRole("button", { name: "Edit dependencies" }).click();
  await expect(box.getByRole("checkbox", { name: /Run tests/ })).toBeDisabled();
  await page.keyboard.press("Escape");
  await node(/Run tests,/).click();
  await graph.getByRole("button", { name: "Open task" }).click();
  await expect(box).toContainText("Waiting for");
  await page.keyboard.press("Escape");
  async function link(checked: boolean) {
    await graph.getByRole("button", { name: "Edit dependencies" }).click();
    await box.getByRole("checkbox", { name: "Backend API" }).setChecked(checked);
    await submit("Save changes");
    await expect(box).not.toBeVisible();
    await expect(connectors).toHaveCount(Number(checked));
  }
  await link(false);
  if (info.project.name === "desktop-1440") {
    await node(/Backend API,/).dragTo(node(/Run tests,/));
    await expect(connectors).toHaveCount(1);
    await click("Critical path");
    await expect(graph.locator("[data-critical=true]")).toHaveCount(2);
    await click("Zoom in graph");
    await click("Fit graph");
    await click("Reset zoom");
    await page.getByText("Project timeline", { exact: true }).click();
    await expect(page.getByRole("region", { name: "Gantt schedule" }).locator("rect")).toHaveCount(
      2,
    );
    await page.getByText("Project timeline", { exact: true }).click();
    const board = page.locator(".board");
    await board
      .getByRole("button", { name: /Backend API/ })
      .dragTo(board.locator("section").nth(1));
    await expect(board.locator("section").nth(1)).toContainText("Backend API");
    await page.getByRole("button", { name: /Undo change/ }).click();
    await expect(board.locator("section").first()).toContainText("Backend API");
  } else await link(true);
  await page.reload();
  await nav("Projects");
  await expect(connectors).toHaveCount(1);
  await expect(node(/Run tests, Waiting, depends on Backend API/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await graph.screenshot({
    path: "test-results/graph-" + info.project.name + ".png",
    animations: "disabled",
  });
  // The owner just edited dependencies. Start this write from the accepted revision,
  // even when the second browser has not received its next polling interval.
  await peer.reload();
  await nav("My tasks", peer);
  await peer.getByText("Backend API", { exact: true }).first().click({ timeout: 30000 });
  await button(peer, "Comment or report delay").click();
  await peer.getByLabel("Message", { exact: true }).fill("The API is delayed by two working days.");
  await peer.locator("dialog").getByRole("button", { name: "Post update" }).click();
  await expect(peer.getByText("What will be affected?")).toBeVisible();
  await expect(button(peer, "Approve dates")).toHaveCount(0);
  await peer.close();
  await page.reload();
  await nav("Home");
  const review = page.locator(".daily-lead").getByRole("button", { name: "Review impact" });
  await expect(review).toBeVisible();
  await screenshot("signed-today");
  await review.click();
  await expect(box.getByText("Impact path")).toBeVisible();
  await box.locator(".change-map button").last().click();
  await expect(box.locator(".change-map button").last()).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(review).toBeVisible();
  await nav("Approvals");
  await click("Load activity");
  await expect(page.getByText(/Message and delay check · Completed/).first()).toBeVisible();
  await page
    .getByText(/Backend API →/)
    .first()
    .click();
  await expect(box).toContainText("2027-03-11");
  await box.getByText("Compare recovery plans").click();
  await expect(box.getByRole("button", { name: "Approve parallel plan" })).toBeVisible();
  await box.getByText("Compare recovery plans").click();
  await screenshot("after-review");
  await submit("Approve dates");
  await expect(box).not.toBeVisible();
  await nav("Projects");
  await expect(page.locator(".board")).toContainText("2027-03-11");
  await screenshot("after-project");
  await page.getByText("What if a task slips?", { exact: true }).click();
  await page.getByLabel("Simulate a delay on").selectOption({ label: "Backend API" });
  await expect(page.locator(".impact-lab")).toContainText("2027-03-15");
  await expect(page.locator(".board")).toContainText("2027-03-11");
  await expect(page.locator(".date-track")).toHaveCount(2);
  await page.locator(".impact-lab").scrollIntoViewIfNeeded();
  await screenshot("scenario");
  await page.getByText("What if a task slips?", { exact: true }).click();
  await nav("Overview");
  await expect(page.getByText("Delivery outlook", { exact: true })).toBeVisible();
  await nav("AI assistant");
  await click("Explain this deadline change");
  await page
    .getByText(/Backend API →/)
    .first()
    .click();
  await expect(box).toContainText("two working days");
  await box.getByText(/Decision history/).click();
  const file = page.waitForEvent("download");
  await submit("Download decision record");
  expect((await file).suggestedFilename()).toMatch(/strata-decision/);
  await page.keyboard.press("Escape");
  await nav("Documents");
  await click("New document");
  await box.getByLabel("Title").fill("Release notes");
  await box.getByLabel("Content").fill("QA follows the backend.");
  await submit("Save document");
  await expect(box).not.toBeVisible();
  await nav("Meetings");
  await click("New meeting");
  await box.getByLabel("Title").fill("Standup");
  await box
    .getByLabel("Transcript or notes")
    .fill("Mina: We agreed to release.\nAlex: I will own the smoke tests.");
  await box.getByRole("checkbox").first().check();
  await submit("Save meeting");
  await expect(box).not.toBeVisible();
  if (info.project.name === "desktop-1440" && process.env.STRATA_REFRESH_TOUR === "1") {
    const capture = async (i: number) => {
      await page.waitForTimeout(600);
      await page.screenshot({ path: "apps/web/public/tour/" + i + ".png" });
    };
    await nav("Home");
    await capture(0);
    await nav("Projects");
    await capture(1);
    await page.locator(".board").getByText("Run tests").click();
    await capture(2);
    await page.keyboard.press("Escape");
    await page.getByText("Project timeline", { exact: true }).click();
    await capture(3);
    await nav("Team chat");
    await capture(4);
    await nav("Meetings");
    await page.getByText("Standup", { exact: false }).first().click();
    await capture(5);
    await page.keyboard.press("Escape");
    await nav("Documents");
    await page
      .getByText(/Release notes/)
      .first()
      .click();
    await capture(6);
    await page.keyboard.press("Escape");
    await nav("AI assistant");
    await click("Explain this deadline change");
    await capture(7);
  }
  for (const label of ["Calendar", "Overview", "Risks", "Members", "Integrations", "Settings"]) {
    await nav(label);
    await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
  }
  await nav("Overview");
  await click("Save weekly snapshot");
  await expect(page.getByText(/Saved the activity/)).toBeVisible();
  await nav("Integrations");
  await page.locator('input[type="file"]').setInputFiles({
    name: "event.ics",
    mimeType: "text/calendar",
    buffer: Buffer.from(
      "BEGIN:VCALENDAR\\nBEGIN:VEVENT\\nUID:planning\\nDTSTART:20270312T100000Z\\nSUMMARY:Planning session\\nEND:VEVENT".replaceAll(
        "\\n",
        "\n",
      ),
    ),
  });
  await page.getByRole("checkbox", { name: /Planning session/ }).check();
  await click("Share selected items");
  await expect(page.getByText(/Imported 1 source/).first()).toBeVisible();
  await nav("Meetings");
  await expect(page.getByText(/Planning session/).first()).toBeVisible();
  await nav("Members");
  await page.getByText("Manage access and invitation links").click();
  page.on("dialog", (d) => d.accept());
  await click("Make admin");
  await expect(page.getByText(/^(Active recently · )?admin$/i)).toBeVisible();
  await page.keyboard.press("Control+k");
  const searchField = box.getByLabel("Search workspace");
  let resumeLookup!: () => void;
  const lookupGate = new Promise<void>(resolve => { resumeLookup = resolve; });
  await page.route("**/api/workspaces/*/search", async route => {
    await lookupGate;
    await route.continue().catch(() => {});
  }, { times: 1 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lookupStarted = page.waitForRequest("**/api/workspaces/*/search");
  await searchField.fill("zznomatchzz");
  await lookupStarted;
  const skeleton = box.locator(".pending-rows");
  await expect(skeleton).toBeVisible();
  await expect(skeleton.locator("i").first()).toHaveCSS("animation-name", "none");
  await expect(box.getByText(/No matching records/)).toHaveCount(0);
  resumeLookup();
  await expect(skeleton).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await searchField.fill("Release notes");
  await expect(box).toContainText("QA follows");
  await page.keyboard.press("Escape");
  await nav("Settings");
  await expect(page.getByText(/Personal AI requests today/)).toBeVisible();
  await page.context().setOffline(true);
  await expect(page.getByRole("button", { name: "Retry refresh" })).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByRole("button", { name: "Retry refresh" })).not.toBeVisible();
  const exported = page.waitForEvent("download");
  await click("Export workspace board");
  expect((await exported).suggestedFilename()).toBe("strata-workspace.json");
  await nav("Inbox");
  await page.getByLabel("Inbox view on this device").selectOption("Decisions");
  await page.getByLabel("Inbox view on this device").selectOption("All");
  await page.getByText("Email preferences", { exact: true }).click();
  await page.getByLabel("Weekly health report", { exact: true }).uncheck();
  await expect(page.getByText(/Saved\. Scheduled email/)).toBeVisible();
  await page.getByLabel("Weekly health report", { exact: true }).check();
  await expect(page.getByText(/Saved\. Scheduled email/)).toBeVisible();
  // Hold the inbox save until another dialog is open.
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/api/workspaces/*/board", async (route) => {
    const req = route.request();
    if (req.method() === "POST" && req.postDataJSON()?.action?.kind === "seen") await gate;
    await route.continue();
  });
  await click("Mark all read");
  await expect(page.locator(".workspace-feedback")).toHaveText("Saving…");
  await page.getByLabel("Switch workspace").selectOption("+");
  await expect(box.getByLabel("Workspace name")).toBeDisabled();
  resume();
  await expect(page.getByText(/\b0 unread/)).toBeVisible();
  await box.getByLabel("Workspace name").fill("Other " + id);
  await submit("Create workspace");
  await expect(page.getByLabel("Switch workspace")).not.toHaveValue(
    new URL(home).pathname.split("/").pop()!,
  );
  await page.getByLabel("Switch workspace").selectOption(new URL(home).pathname.split("/").pop()!);
  await page.waitForURL(home);
  if (info.project.name === "desktop-1440") {
    await page.evaluate(() => {
      const fetch = window.fetch;
      window.fetch = (input, init) => {
        if (input !== "/api/auth/logout") return fetch(input, init);
        window.fetch = fetch;
        return Promise.reject(new TypeError("Offline"));
      };
    });
    await click("Sign out");
    await expect(page.getByRole("alert").filter({ hasText: "Couldn’t sign out" })).toBeVisible();
    expect(page.url()).toBe(home);
  }
  await click("Sign out");
  await page.waitForURL("**/signin");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(pw);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL(home);
  await nav("My tasks");
  await expect(page.locator("main")).toContainText("smoke tests");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await button(page, "Sign out").evaluate((x) => x.getBoundingClientRect().right),
    ).toBeLessThanOrEqual(width + 1);
  }
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((x) => x.impact === "critical").map((x) => x.id)).toEqual([]);
  expect(failures).toEqual([]);
});
