import { getAuthenticatedUser } from "@/lib/real-auth";
import { assertWorkspaceMember, getMongoDb } from "@strata/db";
import { jsonError } from "@/lib/api-utils";
import { z } from "zod";
type Context = { params: Promise<{ workspaceId: string }> };
async function manage(req: Request, c: Context) {
  try {
    const u = await getAuthenticatedUser();
    if (!u) return Response.json({}, { status: 401 });
    const { workspaceId } = await c.params;
    const { role } = await assertWorkspaceMember(workspaceId, u.id);
    if (role !== "owner") return Response.json({}, { status: 403 });
    const db = await getMongoDb(),
      links = db.collection("workspace_invitations");
    const active = { workspaceId, acceptedAt: null, expiresAt: { $gt: new Date() } };
    if (req.method === "GET")
      return Response.json({
        links: await links
          .find(active, { projection: { _id: 0, id: 1, email: 1, expiresAt: 1 } })
          .limit(100)
          .toArray(),
      });
    const parsed = z
      .object({
        id: z.string().min(1).max(120),
        op: z.enum(["revoke", "remove", "admin", "member"]),
      })
      .safeParse(await req.json());
    if (!parsed.success) return Response.json({}, { status: 422 });
    const { op, id } = parsed.data;
    const event = { op, by: u.id, at: new Date() };
    const result =
      op === "revoke"
        ? await links.updateOne(
            { ...active, id },
            { $set: { expiresAt: new Date(), revoked: event } },
          )
        : await db
            .collection<{
              workspaceId: string;
              userId: string;
              role: string;
              status: string;
              events: (typeof event)[];
            }>("workspace_members")
            .updateOne(
              { workspaceId, userId: id, role: { $in: ["member", "admin"] }, status: "active" },
              {
                $set: op === "remove" ? { status: "removed" } : { role: op },
                $push: { events: event },
              },
            );
    if (!result.matchedCount) return Response.json({}, { status: 409 });
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
export { manage as GET, manage as PATCH };
