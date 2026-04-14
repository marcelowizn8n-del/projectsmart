import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { projects } from "../../../../drizzle/schema";
import { z } from "zod";
import { logAudit, getClientInfo } from "@/lib/audit";
import { desc } from "drizzle-orm";

const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  budget: z.string().optional(), // decimal as string
  currency: z.string().length(3).default("BRL"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

/**
 * GET /api/projects - List all projects
 */
export async function GET() {
  const allProjects = await db.query.projects.findMany({
    orderBy: [desc(projects.createdAt)],
  });

  return NextResponse.json(allProjects);
}

/**
 * POST /api/projects - Create a new project
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createProjectSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [project] = await db
    .insert(projects)
    .values(parsed.data)
    .returning();

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "create",
    resource: "project",
    resourceId: project.id,
    details: { name: project.name },
    ...clientInfo,
  });

  return NextResponse.json(project, { status: 201 });
}
