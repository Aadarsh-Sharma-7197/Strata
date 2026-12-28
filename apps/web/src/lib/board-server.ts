import { commit, root, restore } from "./revisions";
import { records } from "./retrieval";
import { syncRecords } from "./record-index";
import "server-only";
import { getMongoDb, assertWorkspaceMember, listUserProjects, listUserTasks } from "@strata/db";
import { empty, apply, type Action, type Data, type Member } from "./team";
import { StrataError } from "@strata/contracts";

export async function access(workspaceId: string, userId: string) {
  const { workspace } = await assertWorkspaceMember(workspaceId, userId);
  const db = await getMongoDb();
  const links = await db
    .collection("workspace_members")
    .find({ workspaceId, status: "active" })
    .toArray();
  const users = await db
    .collection("users")
    .find({ id: { $in: links.map((x) => x.userId) } }, { projection: { id: 1, name: 1 } })
    .toArray();
  const members: Member[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    active: links.some(
      (l) =>
        l.userId === u.id &&
        l.lastSeen instanceof Date &&
        Date.now() - l.lastSeen.getTime() < 70000,
    ),
    role: links.find((l) => l.userId === u.id)!.role,
  }));
  return { workspace, members };
}
// Revisioned workspace. Compare and swap the version so dates + history commit together on standalone Mongo too.
export async function readData(workspaceId: string, userId: string) {
  const db = await getMongoDb();
  const coll = db.collection<{ _id: string; data: Data }>("team_boards");
  const saved = await root(db, workspaceId);
  if (saved) return restore(db, workspaceId, saved);
  const [projects, tasks] = await Promise.all([
    listUserProjects(workspaceId, userId),
    listUserTasks(workspaceId, userId),
  ]);
  const data = empty();
  data.projects = projects.map((p) => ({
    id: p.id,
    title: p.name,
    body: p.description,
    due: p.targetDate || "",
  }));
  const labels = new Set<string>();
  data.counter = Math.max(0, ...tasks.map((t) => Number(t.taskKey.split("-").pop()) || 0));
  data.tasks = tasks.map((t) => {
    const key = labels.has(t.taskKey) ? "STR-" + ++data.counter : t.taskKey;
    labels.add(key);
    return {
      id: t.id,
      project: t.projectId,
      title: t.title,
      body: "",
      owner: t.createdBy,
      priority: "Normal",
      status: t.status === "done" ? "Done" : t.status === "in_progress" ? "Doing" : "To do",
      key,
      parent: "",
      after: [],
      due: t.dueDate || "",
    };
  });
  const result = await coll.findOneAndUpdate(
    { _id: workspaceId },
    { $setOnInsert: { data } },
    { upsert: true, returnDocument: "after" },
  );
  return restore(db, workspaceId, result!.data);
}
export async function writeData(
  workspaceId: string,
  userId: string,
  action: Action,
  version?: number,
) {
  const { members } = await access(workspaceId, userId);
  const actor = members.find((m) => m.id === userId);
  if (!actor) throw new Error("Membership required.");
  const db = await getMongoDb();
  for (let attempt = 0; attempt < 6; attempt++) {
    const data = await readData(workspaceId, userId);
    const prior = data.version;
    if (version !== undefined && prior !== version) break;
    if (action.kind === "review" && version === undefined)
      throw new Error("Refresh before reviewing.");
    const previous = records(data);
    let created;
    try {
      created = apply(data, action, actor, members);
    } catch (error) {
      throw new StrataError({
        status: 422,
        code: "VALIDATION_ERROR",
        message:
          error instanceof Error && error.name === "Error"
            ? error.message
            : "Check the fields and dates, then try again.",
      });
    }
    if (await commit(db, workspaceId, prior, data)) {
      try {
        await syncRecords(db, workspaceId, data, previous);
      } catch {
        console.warn("Workspace search index needs reconciliation");
      }
      if (process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true") {
        try {
          await fetch(
            "https://rest.ably.io/channels/" +
              encodeURIComponent("team:" + workspaceId) +
              "/messages?clientType=server",
            {
              method: "POST",
              headers: {
                Authorization: "Basic " + Buffer.from(process.env.ABLY_API_KEY).toString("base64"),
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ name: "refresh", data: String(data.version) }),
              signal: AbortSignal.timeout(2000),
            },
          );
        } catch {
          /* Polling recovers missed updates. */
        }
      }
      return { data, created, members };
    }
  }
  throw new StrataError({
    status: 409,
    code: "CONFLICT",
    message: "Someone updated this workspace. Refresh and check the latest version before saving.",
  });
}
