import { db } from "@/lib/db";
import { vpsNodes, healthLogs } from "../../drizzle/schema";
import { getNodeSystemInfo } from "@/lib/docker";
import { eq } from "drizzle-orm";

/**
 * Health Collector Worker
 *
 * Runs every 60 seconds. Connects via SSH to each active node
 * and collects system metrics (CPU, RAM, disk, network, uptime).
 */
export async function runHealthCollector(): Promise<void> {
  const nodes = await db.query.vpsNodes.findMany({
    where: eq(vpsNodes.isActive, true),
  });

  for (const node of nodes) {
    try {
      const info = await getNodeSystemInfo(node.id);

      // Persist metrics
      await db.insert(healthLogs).values({
        nodeId: node.id,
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

      // Update node metadata if changed
      await db
        .update(vpsNodes)
        .set({
          os: info.os,
          totalCpuCores: info.cpuCores,
          totalRamMb: info.totalRamMb,
          totalDiskGb: info.totalDiskGb,
          lastSeenAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(vpsNodes.id, node.id));
    } catch (error) {
      console.error(
        `[Health Collector] Failed for node ${node.name} (${node.host}):`,
        error
      );
    }
  }
}
