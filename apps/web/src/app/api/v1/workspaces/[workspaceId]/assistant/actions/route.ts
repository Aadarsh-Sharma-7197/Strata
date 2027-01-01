import { NextResponse } from "next/server";
import { hasProjectPermission } from "@strata/authz";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";
import { AssistantActionExecuteSchema } from "@/lib/assistant-contracts";
import {
  getExecutedActionResult,
  recordExecutedActionResult,
} from "@/lib/assistant-engine";
import { humanTaskStatus } from "@/lib/ux-copy";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const userId = await getCurrentUserId(req);
    const store = getStore();
    const ctx = store.getAuthContext(workspaceId, userId);

    const parsed = AssistantActionExecuteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please check the action details and try again." } },
        { status: 422 },
      );
    }

    const input = parsed.data;
    const idempKey = `${ctx.workspaceId}::${ctx.userId}::${input.actionId}`;
    const fingerprint = JSON.stringify(input);
    const prev = getExecutedActionResult(idempKey);
    if (prev) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        message: prev.message,
        resultHref: prev.resultHref,
      });
    }

    if (input.kind === "create_task") {
      const project = store.getProject(ctx, input.projectId);
      if (!hasProjectPermission(ctx, project, "task:create")) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "You don't have permission to add tasks to this project." } },
          { status: 403 },
        );
      }
      const task = store.createTask(ctx, project.id, {
        title: input.title,
        description: input.description ?? "",
        ownerId: input.ownerId ?? null,
        durationDays: input.durationDays ?? 2,
        committedFinish: input.dueDate ?? null,
        idempotencyKey: `assistant-${input.actionId}`,
      });
      const result = {
        message: `Created "${task.title}" in ${project.name}.`,
        resultHref: `/w/${ctx.workspaceId}/projects/${project.id}/work/${task.id}`,
      };
      recordExecutedActionResult(idempKey, { ...result, fingerprint });
      return NextResponse.json({ ok: true, task, ...result }, { status: 201 });
    }

    if (input.kind === "update_task_deadline") {
      const task = store.getTask(ctx, input.taskId);
      const project = store.getProject(ctx, task.projectId);
      if (!hasProjectPermission(ctx, project, "task:edit")) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "You don't have permission to change deadlines in this project." } },
          { status: 403 },
        );
      }
      if (task.baselineProtected) {
        return NextResponse.json(
          {
            error: {
              code: "APPROVAL_REQUIRED",
              message: "This task has a protected baseline deadline. Review changes so a project lead can approve.",
            },
          },
          { status: 409 },
        );
      }
      const updated = store.updateTask(ctx, task.id, input.expectedVersion, {
        committedFinish: input.proposedDeadline,
      });
      const result = {
        message: `Updated "${updated.title}" deadline.`,
        resultHref: `/w/${ctx.workspaceId}/projects/${project.id}/work/${updated.id}`,
      };
      recordExecutedActionResult(idempKey, { ...result, fingerprint });
      return NextResponse.json({ ok: true, task: updated, ...result });
    }

    if (input.kind === "update_task_status") {
      const task = store.getTask(ctx, input.taskId);
      const project = store.getProject(ctx, task.projectId);
      if (!hasProjectPermission(ctx, project, "task:edit")) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "You don't have permission to update tasks in this project." } },
          { status: 403 },
        );
      }
      const updated = store.updateTask(ctx, task.id, input.expectedVersion, {
        status: input.proposedStatus,
      });
      const result = {
        message: `Moved "${updated.title}" to ${humanTaskStatus(updated.status)}.`,
        resultHref: `/w/${ctx.workspaceId}/projects/${project.id}/work/${updated.id}`,
      };
      recordExecutedActionResult(idempKey, { ...result, fingerprint });
      return NextResponse.json({ ok: true, task: updated, ...result });
    }

    // create_tasks_from_meeting
    const project = store.getProject(ctx, input.projectId);
    if (!hasProjectPermission(ctx, project, "task:create")) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "You don't have permission to create tasks in this project." } },
        { status: 403 },
      );
    }
    const created = input.items.map((item, idx) =>
      store.createTask(ctx, project.id, {
        title: item.title,
        ownerId: item.ownerId ?? null,
        committedFinish: item.dueDate ?? null,
        durationDays: 2,
        idempotencyKey: `assistant-${input.actionId}-${idx}`,
      }),
    );
    const result = {
      message: `Created ${created.length} task${created.length === 1 ? "" : "s"} in ${project.name}.`,
      resultHref: `/w/${ctx.workspaceId}/projects/${project.id}/work`,
    };
    recordExecutedActionResult(idempKey, { ...result, fingerprint });
    return NextResponse.json({ ok: true, count: created.length, ...result }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
