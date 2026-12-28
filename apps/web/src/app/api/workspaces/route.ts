import { assertWorkspaceMember, getMongoDb } from "@strata/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createRealWorkspace, listUserWorkspaces } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    const workspaces = await listUserWorkspaces(user.id);
    return NextResponse.json({ workspaces });
  } catch (err) {
    return jsonError(err);
  }
}

const CreateWsBody = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(50).optional(),
  timezone: z.string().max(64).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    const parsed = CreateWsBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid workspace details." } },
        { status: 422 },
      );
    }
    const workspace = await createRealWorkspace({
      ownerId: user.id,
      name: parsed.data.name,
      slug: parsed.data.slug,
      timezone: parsed.data.timezone ?? user.timezone,
    });
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({}, { status: 401 });
    const { id } = z.object({ id: z.string().min(1).max(100) }).parse(await req.json());
    await assertWorkspaceMember(id, user.id);
    await (
      await getMongoDb()
    )
      .collection("users")
      .updateOne({ id: user.id }, { $set: { preferredWorkspaceId: id } });
    return Response.json({ id });
  } catch (e) {
    return jsonError(e);
  }
}
