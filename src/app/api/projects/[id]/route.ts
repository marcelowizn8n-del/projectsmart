import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { projects } from "../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logAudit, getClientInfo } from "@/lib/audit";

const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  budget: z.string().optional(),
  currency: z.string().length(3).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/projects/:id - Get a project with its applications
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, id),
    with: {
      applications: true,
      environments: {
        with: { node: true },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json(project);
}

/**
 * PATCH /api/projects/:id - Update a project
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updateProjectSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(projects)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(projects.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "update",
    resource: "project",
    resourceId: id,
    details: { changes: parsed.data },
    ...clientInfo,
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/projects/:id - Delete a project (cascades to apps, tasks, envs)
 */
export async function DELETE(request: Request, { params }: RouteParams) {
  const { id } = await params;

  const [deleted] = await db
    .delete(projects)
    .where(eq(projects.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "delete",
    resource: "project",
    resourceId: id,
    details: { name: deleted.name },
    ...clientInfo,
  });

  return NextResponse.json({ success: true });
}
