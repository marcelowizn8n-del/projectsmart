import { NextResponse } from "next/server";
import { uuidParam, containerActionSchema } from "@/lib/validators";
import {
  listContainers,
  containerAction,
  containerLogs,
} from "@/lib/docker";
import { logAudit, getClientInfo } from "@/lib/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/nodes/:id/containers - List all containers on a node
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  try {
    const containers = await listContainers(id);
    return NextResponse.json(containers);
  } catch (error) {
    const message = error instanceof Error ? error.message : "SSH connection failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

/**
 * POST /api/nodes/:id/containers - Manage a container (start/stop/restart)
 * Body: { action: "start"|"stop"|"restart", containerId: string }
 */
export async function POST(request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const body = await request.json();
  const { containerId } = body;

  if (!containerId || typeof containerId !== "string") {
    return NextResponse.json(
      { error: "containerId is required" },
      { status: 400 }
    );
  }

  const parsed = containerActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid action. Must be: start, stop, or restart" },
      { status: 400 }
    );
  }

  try {
    const result = await containerAction(id, containerId, parsed.data.action);

    const clientInfo = getClientInfo(request);
    const auditAction =
      parsed.data.action === "start"
        ? "container_start" as const
        : parsed.data.action === "stop"
        ? "container_stop" as const
        : "container_restart" as const;

    await logAudit({
      action: auditAction,
      resource: "container",
      resourceId: containerId,
      details: { nodeId: id, action: parsed.data.action },
      ...clientInfo,
    });

    return NextResponse.json({ success: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Action failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
