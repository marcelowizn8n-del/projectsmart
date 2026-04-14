import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vpsNodes } from "../../../../../drizzle/schema";
import { updateNodeSchema, uuidParam } from "@/lib/validators";
import { logAudit, getClientInfo } from "@/lib/audit";
import { eq } from "drizzle-orm";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/nodes/:id - Get a single node
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const node = await db.query.vpsNodes.findFirst({
    where: eq(vpsNodes.id, id),
  });

  if (!node) {
    return NextResponse.json({ error: "Node not found" }, { status: 404 });
  }

  return NextResponse.json(node);
}

/**
 * PATCH /api/nodes/:id - Update a node
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = updateNodeSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(vpsNodes)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(vpsNodes.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Node not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "update",
    resource: "vps_node",
    resourceId: id,
    details: { changes: parsed.data },
    ...clientInfo,
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/nodes/:id - Remove a node
 */
export async function DELETE(request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const [deleted] = await db
    .delete(vpsNodes)
    .where(eq(vpsNodes.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Node not found" }, { status: 404 });
  }

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "delete",
    resource: "vps_node",
    resourceId: id,
    details: { name: deleted.name, host: deleted.host },
    ...clientInfo,
  });

  return NextResponse.json({ success: true });
}
