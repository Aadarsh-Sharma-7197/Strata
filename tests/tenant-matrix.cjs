const assert = require("node:assert/strict");
module.exports = async function matrix({ db, a, b, post, origin, workspaceId: w, base }) {
  let checks = 0;
  const call = (url, method, cookie, body) =>
    fetch(origin + "/api/" + url, {
      method,
      headers: { cookie, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
  const status = async (p, allowed, label) => {
    const r = await p;
    assert.ok(allowed.includes(r.status), label + " returned " + r.status);
    checks++;
    return r;
  };
  const get = (path, cookie) => call(path, "GET", cookie);
  const peer = (await (await get("auth/me", b)).json()).user.id;
  const other = (await (await post("workspaces", { name: "Borealis" }, b)).json()).workspace.id;
  const p = async (workspaceId, cookie, name) =>
    (
      await (
        await status(
          post("onboarding/project", { workspaceId, name }, cookie),
          [201],
          "create project",
        )
      ).json()
    ).project.id;
  const project = await p(w, a, "SaffronSecret"),
    foreign = await p(other, b, "CobaltSecret");
  const routes = [
    ...[
      "board",
      "board?since=0",
      "board?token=1",
      "board?revision=missing&part=0",
      "members",
      "tasks",
    ].map((k) => [base + k, "GET"]),
    [base + "members", "PATCH", { op: "admin", id: peer }],
    ["workspaces", "PATCH", { id: w }],
    ["onboarding/project", "POST", { workspaceId: w, name: "Denied" }],
    ["onboarding/invite", "POST", { workspaceId: w, email: "nobody@example.invalid" }],
    [base + "tasks", "POST", { projectId: project, title: "Denied" }],
    ...["list", "activity", "coverage", "save", "enable", "disable", "email"].map((mode) => [
      base + "reports",
      "POST",
      { mode },
    ]),
    ...["lookup", "rebuild", "index", "vector", "semantic"].map((op) => [
      base + "search",
      "POST",
      { op, q: "SaffronSecret", consent: true },
    ]),
    ...[
      { kind: "heartbeat" },
      { kind: "draft", brief: "denied" },
      { kind: "question", question: "denied" },
      { action: { kind: "project", title: "Denied" }, version: 1 },
    ].map((data) => [base + "board", "POST", data]),
  ];
  async function deny(cookie) {
    for (const [url, method, body] of routes) {
      const response = await status(
        call(url, method, cookie, body),
        cookie ? [403, 404] : [401],
        method + " " + url,
      );
      assert.ok(!(await response.text()).includes("SaffronSecret"));
    }
    const list = await get("workspaces", cookie);
    if (cookie) assert.ok(!(await list.json()).workspaces.some((x) => x.id === w));
  }
  await deny("");
  await deny(b);
  await status(get("workspaces/" + other + "/board", a), [404], "reverse isolation");
  await status(
    post(base + "tasks", { projectId: foreign, title: "Wrong parent" }, a),
    [422],
    "parent scope",
  );
  await status(
    post("workspaces/" + other + "/tasks", { projectId: project, title: "Wrong parent" }, b),
    [422],
    "reverse parent scope",
  );
  const members = db.collection("workspace_members");
  await members.insertOne({
    workspaceId: w,
    userId: peer,
    status: "active",
    role: "member",
    joinedAt: new Date(),
  });
  await status(get(base + "board", b), [200], "member read");
  await status(get(base + "members", b), [403], "member links");
  await status(post(base + "reports", { mode: "activity" }, b), [403], "member audit");
  await status(post(base + "reports", { mode: "enable" }, b), [403], "member consent");
  await status(post(base + "search", { op: "rebuild" }, b), [403], "member rebuild");
  await status(
    post("onboarding/invite", { workspaceId: w, email: "third@example.invalid" }, b),
    [403],
    "member invite",
  );
  const ownerOp = (op) => call(base + "members", "PATCH", a, { op, id: peer });
  await status(ownerOp("admin"), [200], "promote");
  await status(post(base + "reports", { mode: "activity" }, b), [200], "admin activity");
  await status(
    post("onboarding/invite", { workspaceId: w, email: "third@example.invalid", role: "admin" }, b),
    [403],
    "admin role limit",
  );
  await status(ownerOp("remove"), [200], "remove");
  await deny(b);
  assert.equal((await (await get(base + "board", a)).json()).data.projects.length, 1);
  assert.ok(!(await (await get(base + "board", a)).text()).includes("CobaltSecret"));
  await status(get("workspaces/" + other + "/board", b), [200], "other membership retained");
  console.log(
    "PASS tenant matrix",
    checks,
    "HTTP decisions across",
    routes.length,
    "route variants",
  );
  if (process.env.VERIFY_LEDGER === "1")
    await require("./audit-matrix.cjs")({ origin, db, w, base, a, b, peer, project, post, get });
};
