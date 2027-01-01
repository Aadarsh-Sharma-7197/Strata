import { test, expect, type APIRequestContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Data } from "../../apps/web/src/lib/team";

test("Strata Assistant · isolated Guest Checkout investigation through verified decision", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(
    process.env.STRATA_TEST_ISOLATED !== "1" || !baseURL?.startsWith("http://127.0.0.1:"),
    "Only creates disposable accounts on an isolated database",
  );
  test.setTimeout(165000);
  const peer = await browser.newPage({ baseURL });
  const request = page.request;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function register(client: APIRequestContext, name: string) {
    const email = crypto.randomUUID() + "@example.invalid";
    const res = await client.post("/api/auth/register", {
      data: { name, email, password: crypto.randomUUID() },
    });
    expect(res.status()).toBe(201);
    const user = (await (await client.get("/api/auth/me")).json()).user;
    return { email, id: user.id };
  }
  const me = await register(request, "Lina Morgan"),
    other = await register(peer.request, "Jordan Lane");
  const workspace = (
    await (
      await request.post("/api/workspaces", { data: { name: "Assistant lab · Sample" } })
    ).json()
  ).workspace.id;
  const home = "/app/w/" + workspace,
    board = "/api/workspaces/" + workspace + "/board",
    endpoint = board.replace(/board$/, "intelligence");
  const read = async (client = request): Promise<Data> =>
    (await (await client.get(board)).json()).data;
  const api = (data: object, client = request) => client.post(endpoint, { data });
  expect((await api({ op: "list", project: "unknown" }, peer.request)).status()).toBe(404);
  const invite = await (
    await request.post("/api/onboarding/invite", {
      data: { workspaceId: workspace, email: other.email },
    })
  ).json();
  await peer.goto(invite.inviteUrl);
  await peer.getByRole("button", { name: "Accept invitation" }).click();
  await peer.waitForURL("**/app/w/*");
  let data = await read();
  async function save(action: object, client = request) {
    const res = await client.post(board, { data: { version: data.version, action } });
    expect(res.status()).toBe(200);
    data = (await res.json()).data;
  }
  await save({
    kind: "project",
    title: "Guest Checkout Launch · Sample",
    body: "Guest checkout and sandbox validation before release.",
    due: "2027-03-15",
  });
  const project = data.projects[0]!.id;
  let after: string[] = [];
  for (const [title, due, owner] of [
    ["Authentication API", "2027-03-08", other.id],
    ["Checkout integration", "2027-03-09", me.id],
    ["Integration tests", "2027-03-10", me.id],
    ["Release preparation", "2027-03-11", me.id],
    ["Optional analytics", "2027-03-12", me.id],
  ]) {
    await save({
      kind: "task",
      project,
      title,
      owner,
      due,
      priority: title === "Optional analytics" ? "Low" : "High",
      duration: 1,
      after,
    });
    after = [data.tasks[0]!.id];
  }
  const task = data.tasks.at(-1)!.id;
  await save({
    kind: "note",
    type: "Meetings",
    title: "Launch readiness",
    project,
    due: "2027-03-05",
    body: "Agreed: test checkout without a saved card.\nAction: Verify sandbox retries\nRisk: callback approval is outstanding.",
  });
  await save({
    kind: "note",
    type: "Documents",
    title: "Checkout requirements",
    project,
    body: "Guest checkout must handle duplicate callback retries.",
  });
  await save(
    {
      kind: "message",
      task,
      project,
      body: "Sandbox callback approval is still pending. Authentication API is delayed by two working days.",
    },
    peer.request,
  );
  const version = data.version,
    risk = data.risks[0]!;
  const scenario = { project, task, risk: risk.id, date: risk.until, mode: "forecast" };
  const pre = await (await api({ op: "preview", scenario, version })).json();
  const approve = { op: "confirm", key: pre.key, choice: "Approve" };
  expect((await api(approve, peer.request)).status()).toBe(409);
  const viewer = await (await api({ op: "preview", scenario, version }, peer.request)).json();
  expect((await api({ ...approve, key: viewer.key }, peer.request)).status()).toBe(403);
  expect((await api({ ...approve, date: "2028-01-01" })).status()).toBe(422);
  await save({ kind: "message", project, task: "", body: "QA will validate the retry path." });
  expect((await api(approve)).status()).toBe(409);
  await page.goto(home);
  await expect(page.getByLabel("Switch workspace")).toBeEnabled();
  await page.getByRole("button", { name: "Open Strata Assistant" }).click();
  const box = page.getByRole("dialog", { name: "Strata Assistant" }),
    question = box.getByLabel("Ask Strata");
  async function ask(text: string) {
    await question.fill(text);
    await question.press("Enter");
    await expect(box.locator(".ix-query")).toHaveText(text, { timeout: 20000 });
    await expect(question).toBeVisible();
  }
  const capture = async (name: string) => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy();
    expect(await box.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBeTruthy();
    if (process.env.STRATA_CAPTURE === "intel")
      await page.screenshot({
        path: "test-results/intel-" + name + "-" + info.project.name + ".png",
        animations: "disabled",
      });
  };
  await expect(box.getByText(/Live recovery plans/)).toBeVisible();
  await ask("Why is our launch delayed?");
  await expect(box.getByText(/Sandbox callback approval is still pending/).first()).toBeVisible();
  await capture("cause");
  await ask("Can we still meet our original deadline?");
  await ask("Compare these options");
  await expect(box.locator(".ix-options button")).toHaveCount(3);
  if (info.project.name === "desktop-1440") await box.getByLabel("Expand assistant").click();
  await capture("compare");
  await ask("Which option creates the least additional workload?");
  await expect(box.locator(".ix-options button")).toHaveCount(2);
  await ask("Show me what happens if we choose that option.");
  await ask("Prepare the second plan.");
  await expect(box.locator(".ix-options button").nth(1)).toHaveAttribute("aria-pressed", "true");
  await box.getByText("Save scenario", { exact: true }).click();
  await expect(box.getByText("Saved scenarios")).toBeVisible();
  expect((await (await api({ op: "list", project }, peer.request)).json()).items).toHaveLength(0);
  await box.getByText("Inspect", { exact: true }).click();
  await box.getByText("Prepare change proposal", { exact: true }).click();
  const apply = box.getByRole("button", { name: /Apply \d+ task changes/ });
  await expect(apply).toBeVisible();
  await apply.scrollIntoViewIfNeeded();
  await capture("preview");
  expect((await read()).version).toBe(data.version);
  const violations = (
    await new AxeBuilder({ page })
      .include("dialog.ix")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze()
  ).violations;
  expect(violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  const confirmation = page.waitForRequest(
    (r) => r.url().endsWith("/intelligence") && r.postDataJSON()?.op === "confirm",
  );
  await apply.click();
  const exact = (await confirmation).postDataJSON();
  await expect(box.getByText(/task changes verified/)).toBeVisible({ timeout: 15000 });
  expect((await api(exact)).status()).toBe(409);
  const updated = await read(peer.request);
  expect(updated.risks[0]?.state).toBe("Approved");
  expect(updated.tasks.find((t) => t.id === task)?.due).toBe("2027-03-10");
  expect(updated.tasks.find((t) => t.title === "Optional analytics")?.due).toBe("");
  expect(updated.version).toBe(data.version + 1);
  await expect
    .poll(async () => await page.locator(".daily-lead").innerText())
    .not.toContain("Review impact");
  await ask("What changed and why?");
  await expect(box.getByText(/Most recent decision/)).toContainText("Approved");
  await capture("history");
  await ask("Summarize the last meeting");
  await box.getByText("Preview meeting tasks").click();
  await box.getByRole("button", { name: "Create 1 task" }).click();
  await expect(box.getByText(/task created and verified/)).toBeVisible();
  expect((await read()).tasks.filter((t) => t.title === "Verify sandbox retries")).toHaveLength(1);
  await expect.poll(async () => page.locator(".daily-lead").count()).toBe(1);
  await ask("Assign Checkout integration to Jordan Lane");
  await box.getByText("Preview assignment").click();
  await box.getByRole("button", { name: "Confirm reassignment" }).click();
  await expect(box.getByText("New assignment verified.")).toBeVisible();
  expect((await read()).tasks.find((t) => t.title === "Checkout integration")?.owner).toBe(
    other.id,
  );
  await page.reload();
  await page.getByRole("button", { name: "Open Strata Assistant" }).click();
  await box.getByRole("button", { name: "History", exact: true }).click();
  const past = box
    .locator("details")
    .filter({ hasText: "Assign Checkout integration to Jordan Lane" })
    .first();
  await past.locator("summary").click();
  await expect(past.getByText("Resume with current data")).toBeVisible();
  expect((await (await api({ op: "history", project }, peer.request)).json()).items).toHaveLength(
    0,
  );
  expect((await api({ op: "metrics" }, peer.request)).status()).toBe(403);
  await box.getByRole("button", { name: "Insights", exact: true }).click();
  await expect(box.getByText("Assistant insights")).toBeVisible();
  await capture("insights");
  await box.getByText("Close insights").click();
  await ask("Mark Checkout integration doing");
  await box.getByText("Preview task change").click();
  await box.getByText("Confirm task change").click();
  await expect(box.getByText("Task change verified.")).toBeVisible();
  const undo = page.waitForRequest(
    (r) => r.url().endsWith("/intelligence") && r.postDataJSON()?.op === "undo",
  );
  await box.getByText("Undo change").click();
  await capture("undo");
  await box.getByText("Confirm undo").click();
  const payload = (await undo).postDataJSON();
  await expect(box.getByText(/Previous board state restored/)).toBeVisible();
  expect(
    (await read(peer.request)).tasks.find((t) => t.title === "Checkout integration")?.status,
  ).toBe("To do");
  expect((await api(payload)).status()).toBe(409);
  if (process.env.STRATA_LIVE_ASSISTANT === "1") {
    await box.getByRole("checkbox", { name: /Send search question/ }).check();
    await ask("Find the checkout requirements. What must guest checkout handle?");
    const cited = box.locator(".ix-block").filter({ hasText: "Optional AI interpretation" });
    await expect(cited.locator("button").first()).toBeVisible();
    await expect(cited.locator("p")).toContainText(/retries|callback/i);
    await capture("gemini");
    const prior = (await read()).version;
    await question.fill("Could you put STR-2 in progress for me?");
    await box.getByText("Draft an edit with Gemini").click();
    await box.getByText("Send request to Gemini").click();
    await expect(question).toHaveValue(/STR-2.*(doing|in progress)/i, { timeout: 22000 });
    expect((await read()).version).toBe(prior);
    await question.fill("");
  }
  await box.getByRole("button", { name: "History", exact: true }).click();
  await box.getByText("Delete history", { exact: true }).click();
  await box.getByText("Confirm delete history").click();
  await expect(box.getByText("Private history")).toHaveCount(0);
  expect((await (await api({ op: "history", project })).json()).items).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await peer.close();
  expect(errors).toEqual([]);
});
