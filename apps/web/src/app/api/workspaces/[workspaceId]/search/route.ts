import { prepareSnapshot, semanticSearch } from "@/lib/semantic";
import { tracked } from "@/lib/run-ledger";
import { access, readData } from "@/lib/board-server";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";
import { allow, limited } from "@/lib/usage";
import { getMongoDb } from "@strata/db";
import { generateGeminiEmbedding } from "@strata/ai";
import { lookup, nearest, collection, syncRecords } from "@/lib/record-index";
import { z } from "zod";
export async function POST(req: Request, c: { params: Promise<{ workspaceId: string }> }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({}, { status: 401 });
    const { workspaceId: w } = await c.params,
      { workspace } = await access(w, user.id);
    const db = await getMongoDb();
    const p = z
      .object({
        op: z.enum(["lookup", "rebuild", "index", "vector", "semantic"]),
        q: z.string().trim().max(500).default(""),
        consent: z.boolean().optional(),
      })
      .safeParse(await req.json());
    if (!p.success)
      return await tracked(w, user.id, "Invalid search command", async () =>
        Response.json({}, { status: 400 }),
      );
    const { op, q, consent } = p.data;
    const model = process.env.GEMINI_EMBEDDING_MODEL;
    const vectors = !!(
      model &&
      process.env.STRATA_VECTOR === "true" &&
      process.env.GEMINI_API_KEY &&
      process.env.STRATA_AI_MODE === "gemini_free"
    );
    if (op === "semantic") {
      return await tracked(w,user.id,"Workspace semantic search",async()=>{
        if(!q) return Response.json({},{status:400});
        const response=await semanticSearch(db,w,q);
        await access(w,user.id);
        return Response.json(response,{headers:{"Cache-Control":"private, no-store"}});
      });
    }
    if (op === "lookup")
      return Response.json({ results: q ? await lookup(db, w, q) : [], vectors });
    return await tracked(
      w,
      user.id,
      { index: "Embed records", vector: "Semantic search", rebuild: "Refresh index" }[op],
      async () => {
        if (op !== "vector" && workspace.role !== "owner")
          return Response.json({}, { status: 403 });
        if (op === "rebuild") {
          if (!(await allow("reindex-" + w, 2))) return limited();
          await syncRecords(db, w, await readData(w, user.id));
          const total=await prepareSnapshot(db,w);
          return Response.json({message:"Indexed "+total+" records for text and semantic search."});
        }
        if (!vectors || !consent || !model) return Response.json({}, { status: 400 });
        const budget = () =>
          allow("vector-app", Number(process.env.STRATA_AI_EMBEDDING_DAILY_CAP || 40), 86400000);
        if (op === "index") {
          const batch = await collection(db)
            .find({ workspace: w, model: { $ne: model } })
            .limit(4)
            .toArray();
          let indexed = 0;
          for (const row of batch) {
            if (!(await budget())) return limited();
            const current = await access(w, user.id);
            if (current.workspace.role !== "owner") return Response.json({}, { status: 403 });
            const result = await tracked(
              w,
              user.id,
              "Embed record",
              async () => {
                const v = await generateGeminiEmbedding(row.title + " " + row.body);
                if (!v) throw Error("Embedding unavailable");
                return v;
              },
              { consent: true, version: row.version },
            ).catch(() => null);
            if (!result)
              return Response.json(
                { message: "Embedding unavailable. Check the configured model." },
                { status: 503 },
              );
            indexed += (
              await collection(db).updateOne(
                { workspace: w, id: row.id, version: row.version },
                { $set: { embedding: result.vector, model } },
              )
            ).modifiedCount;
          }
          return Response.json({
            message: indexed
              ? "Indexed " + indexed + " records. Continue for the next batch."
              : "All indexed records are current.",
          });
        }
        if (!q || !(await budget())) return limited();
        const vec = await generateGeminiEmbedding(q);
        if (!vec) return Response.json({}, { status: 503 });
        const results = await nearest(db, w, vec.vector, model);
        await access(w, user.id);
        return Response.json({ results }, { headers: { "Cache-Control": "private,no-store" } });
      },
      { consent: consent === true },
    );
  } catch (e) {
    return jsonError(e);
  }
}
