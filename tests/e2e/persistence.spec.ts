import { test, expect } from "@playwright/test";

test("workspace boundaries and simultaneous edits preserve the accepted version", async ({
  request,
  playwright,
  baseURL,
}, info) => {
  test.skip(
    process.env.STRATA_TEST_ISOLATED !== "1" || !baseURL?.startsWith("http://127.0.0.1:"),
    "Only on isolated local data",
  );
  const other = await playwright.request.newContext({ baseURL });
  try {
    for (const client of [request, other]) {
      const account = await client.post("/api/auth/register", {
        data: {
          name: "Design tester",
          email: crypto.randomUUID() + "@example.invalid",
          password: crypto.randomUUID(),
        },
      });
      expect(account.status()).toBe(201);
    }
    const res = await request.post("/api/workspaces", { data: { name: "Studio" } });
    const id = (await res.json()).workspace.id;
    const url = "/api/workspaces/" + id + "/board";
    expect((await other.get(url)).status()).toBe(404);
    const { data } = await (await request.get(url)).json();
    expect(data.projects).toEqual([]);
    const manage = "/api/workspaces/" + id + "/members";
    const invite = await request.post("/api/onboarding/invite", {
      data: { workspaceId: id, email: "peer@example.invalid" },
    });
    const link = await invite.json();
    expect((await (await request.get(manage)).json()).links).toHaveLength(1);
    expect((await request.patch(manage, { data: { id: link.inviteId, op: "revoke" } })).ok()).toBe(
      true,
    );
    expect((await (await request.get(manage)).json()).links).toHaveLength(0);
    expect(await (await request.get(link.inviteUrl)).text()).toContain("invitation has expired");
    const me = (await (await request.get("/api/auth/me")).json()).user;
    expect((await request.patch(manage, { data: { id: me.id, op: "member" } })).status()).toBe(409);
    const add = (title: string) =>
      request.post(url, { data: { version: data.version, action: { kind: "project", title } } });
    const writes = await Promise.all([add("Alpha"), add("Beta")]);
    expect(writes.map((x) => x.status()).sort()).toEqual([200, 409]);
    const latest = (await (await request.get(url)).json()).data;
    expect(latest.projects).toHaveLength(1);
    expect(latest.history).toHaveLength(1);
    expect(latest.version).toBe(data.version + 1);
    const jobs = await Promise.all(
      ["One", "Two", "Three"].map((title) =>
        request.post("/api/workspaces/" + id + "/tasks", {
          data: { projectId: latest.projects[0].id, title },
        }),
      ),
    );
    expect(jobs.every((x) => x.ok())).toBe(true);
    const tasks = (await (await request.get(url)).json()).data.tasks;
    const reports = "/api/workspaces/" + id + "/reports";
    const saveReport = () => request.post(reports, { data: { mode: "save" } });
    expect((await (await saveReport()).json()).reports[0].metrics).toContain("3 open tasks");
    expect((await (await saveReport()).json()).reports).toHaveLength(1);
    const search = "/api/workspaces/" + id + "/search";
    expect((await other.post(search, { data: { op: "lookup", q: "three" } })).status()).toBe(404);
    expect(
      (await (await request.post(search, { data: { op: "lookup", q: "three" } })).json()).results[0]
        .title,
    ).toContain("Three");
    expect(new Set(tasks.map((t: { key: string }) => t.key)).size).toBe(3);
  } finally {
    await other.dispose();
  }
});
