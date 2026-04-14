import { NextResponse } from "next/server";
import { uuidParam } from "@/lib/validators";
import { getNodeSystemInfo } from "@/lib/docker";
import { db } from "@/lib/db";
import { healthLogs } from "../../../../../../drizzle/schema";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/nodes/:id/health - Get live system metrics from a node
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!uuidParam.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  try {
    const info = await getNodeSystemInfo(id);

    // Persist the health snapshot
    await db.insert(healthLogs).values({
      nodeId: id,
      cpuUsage: info.cpuUsage,
      ramUsage: info.ramUsage,
      ramUsedMb: info.ramUsedMb,
      diskUsage: info.diskUsage,
      diskUsedGb: info.diskUsedGb,
      uptime: info.uptime,
      loadAvg1: info.loadAvg[0],
      loadAvg5: info.loadAvg[1],
      loadAvg15: info.loadAvg[2],
    });

    return NextResponse.json(info);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Health check failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
