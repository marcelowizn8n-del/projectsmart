import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { hash } from "bcryptjs";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { logAudit, getClientInfo } from "@/lib/audit";

const updateUserSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  email: z.string().email().max(255).optional(),
  role: z.enum(["admin", "member"]).optional(),
  password: z.string().min(8).max(128).optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/users/:id - Get a single user (admin only)
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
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

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(user);
}

/**
 * PATCH /api/users/:id - Update a user (admin only)
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // If changing email, check uniqueness
  if (parsed.data.email) {
    const existing = await db.query.users.findFirst({
      where: eq(users.email, parsed.data.email),
    });
    if (existing && existing.id !== id) {
      return NextResponse.json(
        { error: "Email already in use" },
        { status: 409 }
      );
    }
  }

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (parsed.data.name) updateData.name = parsed.data.name;
  if (parsed.data.email) updateData.email = parsed.data.email;
  if (parsed.data.role) updateData.role = parsed.data.role;
  if (parsed.data.password) {
    updateData.passwordHash = await hash(parsed.data.password, 12);
  }

  const [updated] = await db
    .update(users)
    .set(updateData)
    .where(eq(users.id, id))
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      totpVerified: users.totpVerified,
      updatedAt: users.updatedAt,
    });

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "update",
    resource: "user",
    resourceId: id,
    details: {
      changes: Object.keys(parsed.data),
      updatedBy: session.user.id,
    },
    ...clientInfo,
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/users/:id - Delete a user (admin only, cannot delete self)
 */
export async function DELETE(request: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  // Prevent self-deletion
  if (id === session.user.id) {
    return NextResponse.json(
      { error: "Cannot delete your own account" },
      { status: 400 }
    );
  }

  const [deleted] = await db
    .delete(users)
    .where(eq(users.id, id))
    .returning({ id: users.id, email: users.email, name: users.name });

  if (!deleted) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "delete",
    resource: "user",
    resourceId: id,
    details: { email: deleted.email, deletedBy: session.user.id },
    ...clientInfo,
  });

  return NextResponse.json({ success: true });
}
