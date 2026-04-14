import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vpsNodes } from "../../../../drizzle/schema";
import { createNodeSchema } from "@/lib/validators";
import { logAudit, getClientInfo } from "@/lib/audit";
import { desc } from "drizzle-orm";

/**
 * GET /api/nodes - List all VPS nodes
 */
export async function GET() {
  const nodes = await db.query.vpsNodes.findMany({
    orderBy: [desc(vpsNodes.createdAt)],
  });

  return NextResponse.json(nodes);
}

/**
 * POST /api/nodes - Register a new VPS node
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createNodeSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [node] = await db
    .insert(vpsNodes)
    .values({
      name: parsed.data.name,
      host: parsed.data.host,
      sshPort: parsed.data.sshPort,
      sshUser: parsed.data.sshUser,
      sshKeyType: parsed.data.sshKeyType,
      sshPrivateKeyPath: parsed.data.sshPrivateKeyPath,
      provider: parsed.data.provider,
      region: parsed.data.region,
    })
    .returning();

  const clientInfo = getClientInfo(request);
  await logAudit({
    action: "create",
    resource: "vps_node",
    resourceId: node.id,
    details: { name: node.name, host: node.host },
    ...clientInfo,
  });

  return NextResponse.json(node, { status: 201 });
}
