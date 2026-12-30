import { readFileSync } from "node:fs";
import path from "node:path";
import { Binary, type Db } from "mongodb";
import { collection } from "./record-index";

const width = 256,
  pageSize = 1024;
// The pinned model has normalized BERT WordPiece vocabulary and preweighted vectors.
function loadModel() {
  const folder = path.join(process.cwd(), ".semantic");
  const vocab = new Map(
    Object.entries<number>(
      JSON.parse(readFileSync(path.join(folder, "tokenizer.json"), "utf8")).model.vocab,
    ),
  );
  const bytes = readFileSync(path.join(folder, "model.safetensors"));
  const start = Number(bytes.readBigUInt64LE()) + 8;
  const table = new Float32Array(
    bytes.buffer,
    bytes.byteOffset + start,
    (bytes.length - start) / 4,
  );
  if (table.length !== vocab.size * width) throw Error("Invalid embedding dimensions");
  function tokenize(word: string) {
    const exact = vocab.get(word);
    if (exact !== undefined) return [exact];
    const ids: number[] = [];
    if (word.length > 100) return ids;
    for (let i = 0; i < word.length;) {
      let end = word.length;
      while (end > i) {
        const id = vocab.get((i ? "##" : "") + word.slice(i, end));
        if (id !== undefined) {
          ids.push(id);
          break;
        }
        end--;
      }
      if (end === i) return [];
      i = end;
    }

    return ids;
  }
  return (text: string) => {
    const result = new Float32Array(width);
    const words =
      text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
    for (const word of words)
      for (const id of tokenize(word)) {
        const offset = id * width;
        for (let j = 0; j < width; j++) result[j] = result[j]! + table[offset + j]!;
      }
    const norm = Math.hypot(...result);
    if (norm) for (let j = 0; j < width; j++) result[j] = result[j]! / norm;
    return result;
  };
}
let encode: ReturnType<typeof loadModel> | undefined;
type Index = { ids: string[]; pages: Int8Array[] };
async function build(db: Db, workspace: string) {
  const embed = (encode ??= loadModel());
  const ids: string[] = [],
    pages: Int8Array[] = [];
  const cursor = collection(db)
    .find({ workspace }, { projection: { id: 1, title: 1, body: 1, _id: 0 } })
    .batchSize(1000);
  for await (const row of cursor) {
    if (ids.length >= 125000) throw Error("Local index capacity exceeded");
    const vector = embed(row.title + " " + row.body);
    const offset = (ids.length % pageSize) * width;
    if (offset === 0) pages.push(new Int8Array(pageSize * width));
    const page = pages[pages.length - 1]!;
    for (let j = 0; j < width; j++) page[offset + j] = Math.round(vector[j]! * 127);
    ids.push(row.id);
  }
  return { ids, pages };
}
// Persist compact pages on explicit rebuild. An epoch change invalidates all
// old pages across instances. Incomplete snapshots are never used.
function snapshots(db: Db) {
  return db.collection<{
    workspace: string;
    epoch: number;
    part: number;
    ids: string[];
    vectors: Binary;
    count: number;
    model: string;
  }>("semantic_pages");
}
const model = "potion-8m-bf8b05-v1";
export async function prepareSnapshot(db: Db, workspace: string) {
  const epoch =
    (
      await db
        .collection<{ _id: string; epoch: number }>("search_epochs")
        .findOne({ _id: workspace })
    )?.epoch ?? 0;
  const rows = snapshots(db);
  await rows.createIndex({ workspace: 1, model: 1, epoch: 1, part: 1 }, { unique: true });
  const { ids, pages } = await build(db, workspace);
  for (let p = 0; p < pages.length; p += 8) {
    await rows.bulkWrite(
      pages.slice(p, p + 8).map((page, i) => {
        const part = p + i,
          keys = ids.slice(part * pageSize, (part + 1) * pageSize);
        const filter = { workspace, epoch, model, part };
        return {
          replaceOne: {
            filter,
            replacement: {
              ...filter,
              ids: keys,
              vectors: new Binary(Buffer.from(page.buffer, 0, keys.length * width)),
              count: pages.length,
            },
            upsert: true,
          },
        };
      }),
    );
  }
  await rows.deleteMany({ workspace, epoch: { $lt: epoch } });
  return ids.length;
}
async function loadIndex(db: Db, workspace: string, epoch: number) {
  const rows = await snapshots(db)
    .find({ workspace, epoch, model })
    .sort({ part: 1 })
    .limit(124)
    .toArray();
  if (
    !rows.length ||
    rows.some(
      (r, i) =>
        r.part !== i ||
        r.count !== rows.length ||
        r.vectors.length() !== r.ids.length * width ||
        (i < rows.length - 1 && r.ids.length !== pageSize),
    )
  )
    return build(db, workspace);
  return {
    ids: rows.flatMap((r) => r.ids),
    pages: rows.map(
      (r) =>
        new Int8Array(r.vectors.buffer.buffer, r.vectors.buffer.byteOffset, r.vectors.length()),
    ),
  };
}
// Each warm worker retains at most two workspace indexes. Results are always
// re-read from the authorized workspace. No document text is held in the index.
const cache = new Map<string, { db: Db; epoch: number; index: Promise<Index> }>();
// Copy affected pages only so concurrent searches can finish on their own generation.
async function patchIndex(db: Db, workspace: string, previous: Promise<Index>, delta: string[]) {
  const old = await previous;
  const ids = old.ids.slice(),
    pages = old.pages.slice(),
    copied = new Set<number>();
  const rows = await collection(db)
    .find({ workspace, id: { $in: delta } }, { projection: { id: 1, title: 1, body: 1 } })
    .toArray();
  if (rows.length !== delta.length) return build(db, workspace);
  const positions = new Map(ids.map((id, i) => [id, i]));
  const embed = (encode ??= loadModel());
  for (const row of rows) {
    const i = positions.get(row.id) ?? ids.length;
    if (i >= 125000) throw Error("Local index capacity exceeded");
    ids[i] = row.id;
    const page = Math.floor(i / pageSize),
      start = (i % pageSize) * width;
    if (!copied.has(page)) {
      const buf = new Int8Array(pageSize * width);
      if (pages[page]) buf.set(pages[page]!);
      pages[page] = buf;
      copied.add(page);
    }
    const vec = embed(row.title + " " + row.body);
    for (let j = 0; j < width; j++) pages[page]![start + j] = Math.round(vec[j]! * 127);
  }
  return { ids, pages };
}
export async function semanticSearch(db: Db, workspace: string, q: string) {
  const stamps = db.collection<{ _id: string; epoch: number; delta?: string[] | null }>(
    "search_epochs",
  );
  const stamp = await stamps.findOne({ _id: workspace });
  const epoch = stamp?.epoch ?? 0;
  let saved = cache.get(workspace);
  if (!saved || saved.db !== db || saved.epoch !== epoch) {
    cache.delete(workspace);
    if (cache.size >= 2) cache.delete(cache.keys().next().value!);
    const index =
      saved?.db === db && saved.epoch + 1 === epoch && stamp?.delta
        ? patchIndex(db, workspace, saved.index, stamp.delta)
        : loadIndex(db, workspace, epoch);
    saved = { db, epoch, index };
    cache.set(workspace, saved);
    index.catch(() => {
      if (cache.get(workspace)?.index === index) cache.delete(workspace);
    });
  }
  const { pages, ids } = await saved.index;
  const query = (encode ??= loadModel())(q);
  const best: { id: string; score: number }[] = [];
  for (let i = 0; i < ids.length; i++) {
    const page = pages[Math.floor(i / pageSize)]!,
      offset = (i % pageSize) * width;
    let score = 0;
    for (let j = 0; j < width; j++) score += query[j]! * page[offset + j]!;
    if (score <= 0 || (best.length === 12 && score <= best[11]!.score)) continue;
    best.push({ id: ids[i]!, score });
    best.sort((a, b) => b.score - a.score);
    if (best.length > 12) best.pop();
  }
  const rows = await collection(db)
    .find(
      { workspace, id: { $in: best.map((r) => r.id) } },
      { projection: { _id: 0, id: 1, title: 1, body: 1 } },
    )
    .toArray();
  const byId = new Map(rows.map((r) => [r.id, r]));
  return { indexed: ids.length, results: best.flatMap((r) => byId.get(r.id) ?? []) };
}
