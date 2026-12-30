import { randomUUID } from "node:crypto";
import { getMongoDb } from "@strata/db";
type Run = {
  _id: string;
  workspace: string;
  actor: string;
  operation: string;
  started: Date;
  finished?: Date;
  state: "Started" | "Completed" | "Failed" | "Declined";
  status?: number;
  target?: string;
  version?: number;
  consent?: boolean;
  schema?: 2;
  parent?: string;
};
import { AsyncLocalStorage } from "node:async_hooks";
const lineage = new AsyncLocalStorage<{ workspace: string; id: string }>();
const indexed = new WeakMap<object, Promise<unknown>>();
async function runs() {
  const db = await getMongoDb();
  const rows = db.collection<Run>("operation_runs");
  if (!indexed.has(db))
    indexed.set(
      db,
      Promise.all([
        rows.createIndex({ workspace: 1, started: -1 }),
        db.collection("operation_admissions").createIndex({ workspace: 1, started: -1 }),
      ]).catch((err) => {
        indexed.delete(db);
        throw err;
      }),
    );
  await indexed.get(db);
  return rows;
}
// Store identifiers only. Never persist prompts, workspace text or provider errors here.
export async function tracked<T>(
  workspace: string,
  actor: string,
  operation: string,
  execute: (id: string) => Promise<T>,
  context: Pick<Run, "consent" | "version" | "target"> = {},
) {
  const rows = await runs(),
    _id = randomUUID();
  const started = new Date(),
    caller = lineage.getStore();
  const parent = caller?.workspace === workspace ? caller.id : undefined;
  // The independent admission record must exist before a model call or write can start.
  await (await getMongoDb()).collection<Run>("operation_admissions").insertOne({
    _id,
    workspace,
    actor,
    operation,
    started,
    state: "Started",
    schema: 2,
    ...(parent ? { parent } : {}),
  });
  await rows.insertOne({
    schema: 2,
    ...(parent ? { parent } : {}),
    _id,
    workspace,
    actor,
    operation,
    ...context,
    started,
    state: "Started",
  });
  let status = 500;
  try {
    const result = await lineage.run({ workspace, id: _id }, () => execute(_id));
    status = result instanceof Response ? result.status : 200;
    if (result instanceof Response && !result.url) result.headers.set("X-Strata-Run", _id);
    return result;
  } catch (e) {
    if (e && typeof e === "object" && "status" in e && typeof e.status === "number")
      status = e.status;
    if (e instanceof Error) failureIds.set(e, _id);
    throw e;
  } finally {
    const finished = new Date();
    const state = status >= 500 ? "Failed" : status >= 400 ? "Declined" : "Completed";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const saved = await rows.updateOne(
          { _id, workspace, state: "Started" },
          { $set: { status, finished, state } },
        );
        if (saved.matchedCount || (await rows.findOne({ _id, workspace, state, status }))) break;
      } catch {
        /* the admission remains visible even if the database is offline */
      }
      if (attempt === 2) console.error("Unresolved operation", _id);
      else await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
}
export async function recentRuns(workspace: string) {
  const rows = await runs();
  return rows
    .find({ workspace }, { projection: { workspace: 0 } })
    .sort({ started: -1 })
    .limit(50)
    .toArray();
}

export async function coverage(workspace: string) {
  const db = await getMongoDb();
  const totals = {
    admitted: 0,
    completed: 0,
    declined: 0,
    failed: 0,
    pending: 0,
    stalled: 0,
    missing: 0,
  };
  const cutoff = new Date(Date.now() - 300000);
  const groups = await db
    .collection("operation_admissions")
    .aggregate<{ _id: keyof Omit<typeof totals, "admitted">; count: number }>([
      { $match: { workspace, schema: 2 } },
      {
        $lookup: { from: "operation_runs", localField: "_id", foreignField: "_id", as: "results" },
      },
      { $set: { r: { $first: "$results" } } },
      {
        $group: {
          _id: {
            $switch: {
              branches: [
                {
                  case: {
                    $or: [
                      { $ne: ["$r.workspace", "$workspace"] },
                      { $ne: ["$r.actor", "$actor"] },
                      { $ne: ["$r.operation", "$operation"] },
                      { $ne: ["$r.schema", 2] },
                    ],
                  },
                  then: "missing",
                },
                {
                  case: { $eq: ["$r.state", "Started"] },
                  then: { $cond: [{ $lt: ["$started", cutoff] }, "stalled", "pending"] },
                },
                ...["Completed", "Declined", "Failed"].map((state) => ({
                  case: {
                    $and: [
                      { $eq: ["$r.state", state] },
                      { $eq: [{ $type: "$r.finished" }, "date"] },
                      { $isNumber: "$r.status" },
                      {
                        $gte: [
                          "$r.status",
                          state === "Completed" ? 200 : state === "Declined" ? 400 : 500,
                        ],
                      },
                      {
                        $lt: [
                          "$r.status",
                          state === "Completed" ? 400 : state === "Declined" ? 500 : 600,
                        ],
                      },
                    ],
                  },
                  then: state.toLowerCase(),
                })),
              ],
              default: "missing",
            },
          },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();
  for (const g of groups) {
    totals[g._id] = g.count;
    totals.admitted += g.count;
  }
  const terminal = totals.completed + totals.declined + totals.failed;
  return {
    ...totals,
    terminal,
    percent: totals.admitted ? Math.floor((10000 * terminal) / totals.admitted) / 100 : null,
  };
}

const failureIds = new WeakMap<Error, string>();
export function failureRun(e: unknown) {
  return e instanceof Error ? failureIds.get(e) : undefined;
}
export function activeRun(workspace: string) {
  const ctx = lineage.getStore();
  return ctx?.workspace === workspace ? ctx.id : undefined;
}
