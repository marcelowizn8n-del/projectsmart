import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { applications } from "../../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logAudit, getClientInfo } from "@/lib/audit";

const createAppSchema = z.object({
  name: z.string().min(1).max(255),
  domain: z.string().max(255).optional(),
  techStack: z.array(z.string()).optional(),
  version: z.string().max(50).optional(),
  repositoryUrl: z.string().url().optional(),
});

const updateAppSchema = createAppSchema.partial().extend({
  id: z.string().uuid(),
  status: z
    .enum(["running", "stopped", "deploying", "error", "unknown"])
    .optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/projects/:id/applications - List applications for a project
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;

  const apps = await db.query.applications.findMany({
    where: eq(applications.projectId, id),
    with: { containers: true },
  });

  return NextResponse.json(apps);
}

/**
 * POST /api/projects/:id/applications - Add an application to a project
 */
export async function POST(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const body = await request.json();
  const parsed = createAppSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [app] = await db
    .insert(applications)
    .values({
      projectId: id,
      name: parsed.data.name,
      domain: parsed.data.domain,
      techStack: parsed.data.techStack,
      version: parsed.data.version,
      repositoryUrl: parsed.data.repositoryUrl,
    })
    .returning();

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "create",
    resource: "application",
    resourceId: app.id,
    details: { name: app.name, projectId: id },
    ...clientInfo,
  });

  return NextResponse.json(app, { status: 201 });
}

/**
 * PATCH /api/projects/:id/applications - Update an application
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const body = await request.json();
  const parsed = updateAppSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id: appId, ...updates } = parsed.data;

  const [updated] = await db
    .update(applications)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(applications.id, appId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "update",
    resource: "application",
    resourceId: appId,
    details: { changes: updates },
    ...clientInfo,
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/projects/:id/applications - Delete an application
 * Body: { id: "app-uuid" }
 */
export async function DELETE(request: Request) {
  const { id: appId } = await request.json();

  if (!appId) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const [deleted] = await db
    .delete(applications)
    .where(eq(applications.id, appId))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "delete",
    resource: "application",
    resourceId: appId,
    details: { name: deleted.name },
    ...clientInfo,
  });

  return NextResponse.json({ success: true });
}
