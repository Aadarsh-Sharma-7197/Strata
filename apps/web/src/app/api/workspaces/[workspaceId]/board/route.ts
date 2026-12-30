import { heartbeat, redisConfigured } from "@/lib/presence";
import { audioType, maxAudio, transcribe } from "@/lib/meeting-audio";
import { tracked } from "@/lib/run-ledger";
import { channelScope, subscribeToken } from "@/lib/realtime";
import { readPart, root, transport } from "@/lib/revisions";
import { assertWorkspaceMember, getMongoDb } from "@strata/db";
import { aiBudget, limited } from "@/lib/usage";
import { answer } from "@/lib/answers";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { access, readData, writeData } from "@/lib/board-server";
import { command } from "@/lib/team";
import { jsonError } from "@/lib/api-utils";
import { z } from "zod";
import { generatePlanDraft } from "@strata/ai";
type Context = { params: Promise<{ workspaceId: string }> };
const aiReady = () =>
  !!(
    process.env.STRATA_ENV_MODE !== "public_demo" &&
    process.env.GEMINI_API_KEY &&
    process.env.GEMINI_MODEL &&
    process.env.STRATA_AI_MODE === "gemini_free"
  );
const pushReady = () => !!(process.env.ABLY_API_KEY && process.env.STRATA_PUSH === "true");
export async function GET(req: Request, c: Context) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({}, { status: 401 });
    const { workspaceId } = await c.params;
    const { members } = await access(workspaceId, user.id);
    if (new URL(req.url).searchParams.has("token") && pushReady()) {
      const channel = channelScope(workspaceId, members);
      const token = await subscribeToken(process.env.ABLY_API_KEY!, user.id, channel);
      return Response.json(
        { token, channel },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const params = new URL(req.url).searchParams;
    const rev = params.get("revision");
    if (rev) {
      const part = Number(params.get("part")),
        db = await getMongoDb(),
        current = await root(db, workspaceId);
      if (
        !current ||
        !("revision" in current) ||
        rev !== current.revision ||
        !Number.isInteger(part) ||
        part < 0 ||
        part >= current.count
      )
        return Response.json({}, { status: 409 });
      return new Response(new Uint8Array(await readPart(db, workspaceId, rev, part)), {
        headers: {
          "Content-Type": "application/octet-stream",
          "Cache-Control": "private,no-store",
        },
      });
    }
    const since = new URL(req.url).searchParams.get("since");
    if (
      since !== null &&
      (await (
        await getMongoDb()
      )
        .collection<{ _id: string; data: { version: number } }>("team_boards")
        .findOne({ _id: workspaceId, "data.version": Number(since) }, { projection: { _id: 1 } }))
    )
      return Response.json({ members });
    return Response.json({
      ...(await transport(await getMongoDb(), workspaceId, await readData(workspaceId, user.id))),
      members,
      ai: aiReady(),
      push: pushReady(),
    });
  } catch (e) {
    return jsonError(e);
  }
}
export async function POST(req: Request, c: Context) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: { message: "Sign in again." } }, { status: 401 });
    const { workspaceId } = await c.params;
    if (req.headers.get("content-type") === "application/octet-stream") {
      await access(workspaceId, user.id);
      const consent = req.headers.get("x-strata-audio-consent") === "granted";
      return await tracked(
        workspaceId,
        user.id,
        "Meeting transcription",
        async () => {
          if (!aiReady() || !consent) return Response.json({}, { status: 403 });
          const size = Number(req.headers.get("content-length"));
          if (!size || size > maxAudio) return Response.json({}, { status: 413 });
          const bytes = Buffer.from(await req.arrayBuffer());
          const mime = audioType(bytes);
          if (!mime || bytes.length !== size) return Response.json({}, { status: 415 });
          if (!(await aiBudget(user.id))) return limited();
          try {
            return Response.json(
              { text: await transcribe(bytes, mime) },
              { headers: { "Cache-Control": "no-store" } },
            );
          } catch {
            return Response.json({}, { status: 503 });
          }
        },
        { consent },
      );
    }
    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") return Response.json({}, { status: 400 });
    if (payload.kind === "heartbeat") {
      const db = await getMongoDb();
      const filter = { workspaceId, userId: user.id, status: "active" };
      if (redisConfigured()) {
        const member = await db.collection("workspace_members").findOne(filter, { projection: { _id: 1 } });
        if (!member) return new Response(null, { status: 404 });
        if (await heartbeat(workspaceId, user.id)) return new Response(null, { status: 204 });
      }
      const link = await db
        .collection("workspace_members")
        .updateOne(
          filter,
          { $set: { lastSeen: new Date() } },
        );
      return new Response(null, { status: link.matchedCount ? 204 : 404 });
    }
    if (payload.kind === "question" || payload.kind === "draft") {
      await access(workspaceId, user.id);
      return await tracked(
        workspaceId,
        user.id,
        payload.kind === "question" ? "Assistant answer" : "Plan draft",
        async (runId) => {
          if (payload.kind === "question") {
            const q = z.string().trim().min(3).max(500).safeParse(payload.question);
            if (!q.success || !aiReady() || payload.consent !== true)
              return Response.json({}, { status: 400 });
            if (!(await aiBudget(user.id))) return limited();
            return Response.json(
              await answer(await readData(workspaceId, user.id), q.data, user.id),
            );
          }
          if (payload.kind === "draft") {
            await access(workspaceId, user.id);
            const brief = z.string().trim().min(5).max(6000).safeParse(payload.brief);
            if (!brief.success || !aiReady() || payload.consent !== true)
              return Response.json(
                {
                  error: { message: "Enable Gemini and confirm a brief of 5 to 6,000 characters." },
                },
                { status: 400 },
              );
            if (!(await aiBudget(user.id))) return limited();
            const draft = await generatePlanDraft({
              userId: user.id,
              briefText: brief.data,
              runId,
              sourceRevision: 1,
              existingTasks: [],
            });
            if (draft.mode !== "gemini_free" || !draft.tasks.length)
              return Response.json(
                {
                  error: {
                    message:
                      "The model didn’t return a usable plan. Try a shorter brief or use the editable template.",
                  },
                },
                { status: 503 },
              );
            return Response.json({
              plan: draft.tasks.map((t) => ({
                title: t.title,
                due: t.targetFinish || "",
                after: t.predecessorTempKeys.map((k) =>
                  draft.tasks.findIndex((other) => other.tempKey === k),
                ),
              })),
            });
          }
        },
        { consent: payload.consent === true },
      );
    }
    const parsed = z
      .object({ action: command, version: z.number().int().nonnegative() })
      .safeParse(payload);
    if (!parsed.success) {
      await access(workspaceId, user.id);
      return await tracked(workspaceId, user.id, "Invalid board command", async () =>
        Response.json(
          { error: { message: "Check name, dates and required fields." } },
          { status: 422 },
        ),
      );
    }
    const { action, version } = parsed.data;
    const save = () => writeData(workspaceId, user.id, parsed.data.action, parsed.data.version);
    await assertWorkspaceMember(workspaceId, user.id);
    const operations = {
      review: "Review schedule",
      message: "Message and delay check",
      note: "Save note and actions",
      project: "Save project plan",
      task: "Save task",
      repo: "Change repository sync",
      import: "Import records",
      editProject: "Edit project",
      seen: "Read updates",
    };
    const respond = async () => {
      const { data, ...rest } = await save();
      return Response.json({
        ...rest,
        ...(await transport(await getMongoDb(), workspaceId, data)),
      });
    };
    if (action.kind === "seen") return await respond();
    return await tracked(
      workspaceId,
      user.id,
      action.kind === "review" ? action.choice + " schedule" : operations[action.kind],
      respond,
      {
        version,
        ...(action.kind === "review" && z.string().uuid().safeParse(action.id).success
          ? { target: action.id }
          : {}),
      },
    );
  } catch (e) {
    return jsonError(e);
  }
}
