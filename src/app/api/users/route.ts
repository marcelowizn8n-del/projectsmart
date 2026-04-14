import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { hash } from "bcryptjs";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { logAudit, getClientInfo } from "@/lib/audit";

const createUserSchema = z.object({
  email: z.string().email().max(255),
  name: z.string().min(1).max(255),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "member"]).default("member"),
});

/**
 * GET /api/users - List all users (admin only)
 */
export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allUsers = await db.query.users.findMany({
    columns: {
      id: true,
      email: true,
      name: true,
      role: true,
      totpVerified: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(allUsers);
}

/**
 * POST /api/users - Create a new user (admin only)
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Check if email already exists
  const existing = await db.query.users.findFirst({
    where: eq(users.email, parsed.data.email),
  });

  if (existing) {
    return NextResponse.json(
      { error: "Email already in use" },
      { status: 409 }
    );
  }

  const passwordHash = await hash(parsed.data.password, 12);

  const [user] = await db
    .insert(users)
    .values({
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
      role: parsed.data.role,
    })
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    });

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "create",
    resource: "user",
    resourceId: user.id,
    details: { email: user.email, role: user.role, createdBy: session.user.id },
    ...clientInfo,
  });

  return NextResponse.json(user, { status: 201 });
}
