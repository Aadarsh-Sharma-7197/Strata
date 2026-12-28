import { writeData } from "@/lib/board-server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { updateUserProfile } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";
import { jsonError } from "@/lib/api-utils";

export const runtime = "nodejs";

const ProjectBody = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2, "Enter a project name.").max(100),
  description: z.string().max(1000).optional(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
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
    const parsed = ProjectBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid project.",
          },
        },
        { status: 422 },
      );
    }
    const { data, created } = await writeData(parsed.data.workspaceId, user.id, {
      kind: "project",
      title: parsed.data.name,
      body: parsed.data.description || "",
      due: parsed.data.targetDate || "",
    });
    const project = {
      id: created,
      name: data.projects[0]!.title,
      workspaceId: parsed.data.workspaceId,
    };
    if (user.onboardingStep < 6) await updateUserProfile(user.id, { onboardingStep: 5 });
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
