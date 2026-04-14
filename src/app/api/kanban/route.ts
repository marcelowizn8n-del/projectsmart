import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { tasks } from "../../../../drizzle/schema";
import { eq, and, asc } from "drizzle-orm";
import { z } from "zod";
import { logAudit, getClientInfo } from "@/lib/audit";

const createTaskSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  status: z
    .enum(["ideas", "backlog", "in_progress", "review", "production", "done"])
    .default("ideas"),
  priority: z.enum(["critical", "high", "medium", "low"]).default("medium"),
  tags: z.array(z.string()).optional(),
  dueDate: z.string().datetime().optional(),
  assigneeId: z.string().uuid().optional(),
  errorLink: z.string().url().optional(),
  errorPayload: z.record(z.unknown()).optional(),
});

const updateTaskSchema = createTaskSchema.partial().extend({
  id: z.string().uuid(),
});

/**
 * GET /api/kanban?projectId=xxx - Get all tasks for a project, ordered by column position
 */
export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get("projectId");

  if (!projectId) {
    return NextResponse.json(
      { error: "projectId query parameter is required" },
      { status: 400 }
    );
  }

  const allTasks = await db.query.tasks.findMany({
    where: eq(tasks.projectId, projectId),
    orderBy: [asc(tasks.position)],
  });

  // Group by status (column)
  const columns = [
    "ideas",
    "backlog",
    "in_progress",
    "review",
    "production",
    "done",
  ] as const;

  const board = columns.map((status) => ({
    id: status,
    title: columnTitle(status),
    tasks: allTasks.filter((t) => t.status === status),
  }));

  return NextResponse.json(board);
}

/**
 * POST /api/kanban - Create a new task
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Get max position in the target column
  const existingTasks = await db.query.tasks.findMany({
    where: and(
      eq(tasks.projectId, parsed.data.projectId),
      eq(tasks.status, parsed.data.status)
    ),
    orderBy: [asc(tasks.position)],
  });

  const maxPosition =
    existingTasks.length > 0
      ? Math.max(...existingTasks.map((t) => t.position))
      : -1;

  const [task] = await db
    .insert(tasks)
    .values({
      ...parsed.data,
      position: maxPosition + 1,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    })
    .returning();

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "create",
    resource: "task",
    resourceId: task.id,
    details: { title: task.title, status: task.status },
    ...clientInfo,
  });

  return NextResponse.json(task, { status: 201 });
}

/**
 * PATCH /api/kanban - Update a task
 */
export async function PATCH(request: Request) {
  const body = await request.json();
  const parsed = updateTaskSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, ...updates } = parsed.data;

  const [updated] = await db
    .update(tasks)
    .set({
      ...updates,
      dueDate: updates.dueDate ? new Date(updates.dueDate) : undefined,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "update",
    resource: "task",
    resourceId: id,
    details: { changes: updates },
    ...clientInfo,
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/kanban - Delete a task
 */
export async function DELETE(request: NextRequest) {
  const taskId = request.nextUrl.searchParams.get("id");

  if (!taskId) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const [deleted] = await db
    .delete(tasks)
    .where(eq(tasks.id, taskId))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "delete",
    resource: "task",
    resourceId: taskId,
    details: { title: deleted.title },
    ...clientInfo,
  });

  return NextResponse.json({ success: true });
}

function columnTitle(
  status:
    | "ideas"
    | "backlog"
    | "in_progress"
    | "review"
    | "production"
    | "done"
): string {
  const titles: Record<string, string> = {
    ideas: "Ideias",
    backlog: "Backlog",
    in_progress: "Em Progresso",
    review: "Revisao",
    production: "Em Producao",
    done: "Concluido",
  };
  return titles[status] || status;
}
