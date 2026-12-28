import { NextResponse } from "next/server";
import { z } from "zod";
import { access, readData, writeData } from "@/lib/board-server";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const TaskBody = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await context.params;
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    await access(workspaceId, user.id);
    const tasks = (await readData(workspaceId, user.id)).tasks.map((t) => ({
      ...t,
      taskKey: t.key,
      projectId: t.project,
      dueDate: t.due || null,
      workspaceId,
    }));
    return NextResponse.json({ tasks });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request, context: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await context.params;
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in required." } },
        { status: 401 },
      );
    }
    const parsed = TaskBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid task payload." } },
        { status: 422 },
      );
    }
    const { data } = await writeData(workspaceId, user.id, {
      kind: "task",
      project: parsed.data.projectId,
      title: parsed.data.title,
      owner: user.id,
      due: parsed.data.dueDate || "",
    });
    const t = data.tasks[0]!;
    const task = {
      ...t,
      workspaceId,
      taskKey: t.key,
      projectId: t.project,
      dueDate: t.due || null,
    };
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
