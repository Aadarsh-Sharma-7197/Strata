import { privateSource } from "./imports";
import type { Db } from "mongodb";
import { terms, rank, records, type RecordText } from "./retrieval";
import type { Data } from "./team";
type Entry = RecordText & {
  workspace: string;
  version: number;
  words: string[];
  embedding?: number[];
  model?: string;
};
export const collection = (db: Db) => db.collection<Entry>("work_search");
const init = new WeakMap<Db, Promise<unknown>>();
export async function prepare(db: Db) {
  if (!init.has(db))
    init.set(
      db,
      collection(db)
        .createIndexes([
          { key: { workspace: 1, id: 1 }, unique: true },
          { key: { workspace: 1, words: 1 } },
        ])
        .catch((e) => {
          init.delete(db);
          throw e;
        }),
    );
  await init.get(db);
}
export function entry(workspace: string, version: number, r: RecordText): Entry {
  const body = r.body.slice(0, 4000);
  return { workspace, version, id: r.id, title: r.title, body, words: terms(r.title + " " + body) };
}
export async function syncRecords(db: Db, workspace: string, d: Data, previous?: RecordText[]) {
  await prepare(db);
  const prior =
    previous ??
    (await collection(db)
      .find({ workspace }, { projection: { id: 1, title: 1, body: 1 } })
      .toArray());
  const map = new Map(prior.map((r) => [r.id, r]));
  const restricted = new Set(d.notes.filter((n) => privateSource(n.ref)).map((n) => n.id));
  const current = records(d).filter((r) => !restricted.has(r.id));
  const ids = new Set(current.map((r) => r.id));
  const removed = prior.filter((r) => !ids.has(r.id)).map((r) => r.id);
  for (let n = 0; n < removed.length; n += 250)
    await collection(db).deleteMany({
      workspace,
      id: { $in: removed.slice(n, n + 250) },
      version: { $lte: d.version },
    });
  const changed = current.filter((r) => {
    const old = map.get(r.id);
    return !old || old.title !== r.title || old.body.slice(0, 4000) !== r.body.slice(0, 4000);
  });
  for (let start = 0; start < changed.length; start += 250) {
    const ops = changed.slice(start, start + 250).map((r) => ({
      updateOne: {
        filter: { workspace, id: r.id, version: { $not: { $gt: d.version } } },
        update: {
          $set: entry(workspace, d.version, r),
          $unset: { embedding: "", model: "" } as const,
        },
        upsert: true,
      },
    }));
    await collection(db).bulkWrite(ops, { ordered: false });
  }
  if (!previous || changed.length || removed.length)
    await db
      .collection<{ _id: string; epoch: number; delta: string[] | null }>("search_epochs")
      .updateOne(
        { _id: workspace },
        {
          $inc: { epoch: 1 },
          $set: {
            delta:
              previous && removed.length === 0 && changed.length <= 500
                ? changed.map((t) => t.id)
                : null,
          },
        },
        { upsert: true },
      );
}
export async function lookup(db: Db, workspace: string, q: string) {
  const tokens = terms(q).slice(0, 12);
  const rows = await collection(db)
    .find(
      { workspace, words: { $in: tokens } },
      { projection: { id: 1, title: 1, body: 1, _id: 0 }, maxTimeMS: 1200 },
    )
    .limit(400)
    .toArray();
  return rank(rows, q);
}
export async function nearest(db: Db, workspace: string, queryVector: number[], model: string) {
  return collection(db)
    .aggregate<RecordText>(
      [
        {
          $vectorSearch: {
            index: "strata_vector",
            path: "embedding",
            queryVector,
            filter: { workspace, model },
            numCandidates: 120,
            limit: 12,
          },
        },
        { $match: { workspace, model } },
        { $project: { _id: 0, id: 1, title: 1, body: 1 } },
      ],
      { maxTimeMS: 2500 },
    )
    .toArray();
}
