import type { Db } from "mongodb";
import { gzipSync, gunzipSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import type { Data } from "./team";
export type Pointer = { revision: string; count: number; version: number };
type Root = { _id: string; data: Data | Pointer };
type Chunk = {
  workspace: string;
  revision: string;
  part: number;
  payload: string;
  expires?: Date;
  created: Date;
};
const chunks = (db: Db) => db.collection<Chunk>("board_pages");
const boards = (db: Db) => db.collection<Root>("team_boards");
const size = 512 * 1024;
export async function root(db: Db, w: string) {
  return (await boards(db).findOne({ _id: w }))?.data;
}
export async function readPart(db: Db, w: string, revision: string, part: number) {
  const row = await chunks(db).findOne({ workspace: w, revision, part });
  if (!row) throw Error("Missing workspace page. Refresh before continuing.");
  return gunzipSync(Buffer.from(row.payload, "base64"), { maxOutputLength: size });
}
export async function restore(db: Db, w: string, value: Data | Pointer) {
  if (!("revision" in value)) return value;
  const rows = await chunks(db)
    .find({ workspace: w, revision: value.revision })
    .sort({ part: 1 })
    .toArray();
  if (rows.length !== value.count) throw Error("Incomplete revision. No changes applied.");
  const d = JSON.parse(
    Buffer.concat(
      rows.map((x) => gunzipSync(Buffer.from(x.payload, "base64"), { maxOutputLength: size })),
    ).toString("utf8"),
  ) as Data;
  if (d.version !== value.version) throw Error("Unexpected revision");
  return d;
}
// Prepare complete immutable pages before publishing one pointer. A failed compare-and-swap cannot expose a partial revision.
export async function commit(db: Db, w: string, prior: number, data: Data) {
  const buffer = Buffer.from(JSON.stringify(data));
  let next: Data | Pointer = data;
  if (buffer.length > size) {
    const revision = randomUUID(),
      count = Math.ceil(buffer.length / size);
    next = { version: data.version, revision, count };
    await chunks(db).createIndexes([
      { key: { workspace: 1, revision: 1, part: 1 }, unique: true },
      { key: { expires: 1 }, expireAfterSeconds: 0 },
    ]);
    const created = new Date();
    for (let start = 0; start < count; start += 8) {
      await chunks(db).insertMany(
        Array.from({ length: Math.min(count - start, 8) }, (_, i) => {
          const part = start + i;
          return {
            workspace: w,
            revision,
            part,
            created,
            payload: gzipSync(buffer.subarray(part * size, (part + 1) * size), {
              level: 1,
            }).toString("base64"),
          };
        }),
      );
    }
  }
  const old = await boards(db).findOneAndUpdate(
    { _id: w, "data.version": prior },
    { $set: { data: next } },
    { returnDocument: "before", projection: { "data.revision": 1 } },
  );
  const obsolete = old
    ? (old.data as Pointer | undefined)?.revision
    : "revision" in next
      ? next.revision
      : undefined;
  if (obsolete)
    await chunks(db)
      .updateMany(
        { workspace: w, revision: obsolete },
        { $set: { expires: new Date(Date.now() + 300000) } },
      )
      .catch(() => console.warn("Retirement deferred"));
  return !!old;
}
export async function transport(db: Db, w: string, data: Data) {
  if (Buffer.byteLength(JSON.stringify(data)) <= size) return { data };
  const latest = await root(db, w);
  if (!latest) throw Error("Missing board");
  return "revision" in latest ? { pointer: latest } : { data: latest };
}
