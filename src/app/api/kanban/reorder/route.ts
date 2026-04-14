import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { tasks } from "../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const reorderSchema = z.object({
  taskId: z.string().uuid(),
  newStatus: z.enum([
    "ideas",
    "backlog",
    "in_progress",
    "review",
    "production",
    "done",
  ]),
  newPosition: z.number().int().min(0),
});

/**
 * POST /api/kanban/reorder - Move a task to a new column/position after drag-and-drop
 *
 * This updates the dragged task's status and position, then reindexes
 * all tasks in the affected columns to keep positions sequential.
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = reorderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { taskId, newStatus, newPosition } = parsed.data;

  // Get the task being moved
  const task = await db.query.tasks.findFirst({
    where: eq(tasks.id, taskId),
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const oldStatus = task.status;

  // Update the moved task
  await db
    .update(tasks)
    .set({
      status: newStatus,
      position: newPosition,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  // Reindex positions in the destination column
  const destTasks = await db.query.tasks.findMany({
    where: eq(tasks.status, newStatus),
    orderBy: (t, { asc }) => [asc(t.position), asc(t.updatedAt)],
  });

  // Assign sequential positions, keeping the moved task at newPosition
  const withoutMoved = destTasks.filter((t) => t.id !== taskId);
  const reordered = [
    ...withoutMoved.slice(0, newPosition),
    { id: taskId },
    ...withoutMoved.slice(newPosition),
  ];

  const updates = reordered.map((t, index) =>
    db
      .update(tasks)
      .set({ position: index })
      .where(eq(tasks.id, t.id))
  );

  await Promise.all(updates);

  // If the task moved between columns, reindex the source column too
  if (oldStatus !== newStatus) {
    const srcTasks = await db.query.tasks.findMany({
      where: eq(tasks.status, oldStatus),
      orderBy: (t, { asc }) => [asc(t.position)],
    });

    const srcUpdates = srcTasks.map((t, index) =>
      db
        .update(tasks)
        .set({ position: index })
        .where(eq(tasks.id, t.id))
    );

    await Promise.all(srcUpdates);
  }

  return NextResponse.json({ success: true });
}
