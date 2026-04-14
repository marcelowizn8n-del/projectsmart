import { sshPool } from "./ssh";
import { readFileSync } from "fs";
import { db } from "./db";
import { vpsNodes } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: string;
  state: string;
  ports: DockerPort[];
  labels: Record<string, string>;
  created: string;
}

export interface DockerPort {
  host: number | null;
  container: number;
  protocol: string;
}

export interface NodeSystemInfo {
  os: string;
  kernel: string;
  hostname: string;
  cpuCores: number;
  totalRamMb: number;
  totalDiskGb: number;
  uptime: number;
  loadAvg: [number, number, number];
  cpuUsage: number;
  ramUsage: number;
  ramUsedMb: number;
  diskUsage: number;
  diskUsedGb: number;
}

/**
 * Connect to a VPS node via SSH using its stored credentials.
 */
async function connectToNode(nodeId: string) {
  const node = await db.query.vpsNodes.findFirst({
    where: eq(vpsNodes.id, nodeId),
  });

  if (!node) throw new Error(`Node ${nodeId} not found`);
  if (!node.sshPrivateKeyPath) throw new Error(`Node ${nodeId} has no SSH key configured`);

  let privateKey: string;
  try {
    privateKey = readFileSync(node.sshPrivateKeyPath, "utf-8");
  } catch {
    throw new Error(`Cannot read SSH key at ${node.sshPrivateKeyPath}`);
  }

  const client = await sshPool.getConnection({
    nodeId: node.id,
    host: node.host,
    port: node.sshPort,
    username: node.sshUser,
    privateKey,
  });

  return { client, node };
}

/**
 * List all Docker containers on a remote node.
 */
export async function listContainers(nodeId: string): Promise<DockerContainer[]> {
  await connectToNode(nodeId);

  try {
    const output = await sshPool.exec(
      nodeId,
      `docker ps -a --format '{{json .}}' --no-trunc`
    );

    if (!output.trim()) return [];

    return output
      .trim()
      .split("\n")
      .map((line) => {
        const raw = JSON.parse(line);
        return {
          id: raw.ID,
          name: raw.Names,
          image: raw.Image,
          status: raw.Status,
          state: raw.State,
          ports: parsePorts(raw.Ports || ""),
          labels: parseLabels(raw.Labels || ""),
          created: raw.CreatedAt,
        };
      });
  } finally {
    sshPool.releaseConnection(nodeId);
  }
}

/**
 * Inspect a specific container by ID.
 */
export async function inspectContainer(
  nodeId: string,
  containerId: string
): Promise<Record<string, unknown>> {
  await connectToNode(nodeId);

  try {
    const output = await sshPool.exec(
      nodeId,
      `docker inspect ${sanitizeId(containerId)}`
    );
    const parsed = JSON.parse(output);
    return parsed[0] || {};
  } finally {
    sshPool.releaseConnection(nodeId);
  }
}

/**
 * Manage container lifecycle: start, stop, restart.
 */
export async function containerAction(
  nodeId: string,
  containerId: string,
  action: "start" | "stop" | "restart"
): Promise<string> {
  const validActions = ["start", "stop", "restart"];
  if (!validActions.includes(action)) {
    throw new Error(`Invalid action: ${action}`);
  }

  await connectToNode(nodeId);

  try {
    const output = await sshPool.exec(
      nodeId,
      `docker ${action} ${sanitizeId(containerId)}`
    );
    return output.trim();
  } finally {
    sshPool.releaseConnection(nodeId);
  }
}

/**
 * Get container logs (last N lines).
 */
export async function containerLogs(
  nodeId: string,
  containerId: string,
  tailLines = 100
): Promise<string> {
  await connectToNode(nodeId);

  try {
    const n = Math.min(Math.max(1, tailLines), 5000);
    const output = await sshPool.exec(
      nodeId,
      `docker logs --tail ${n} ${sanitizeId(containerId)} 2>&1`
    );
    return output;
  } finally {
    sshPool.releaseConnection(nodeId);
  }
}

/**
 * Collect system metrics from a remote node via SSH.
 */
export async function getNodeSystemInfo(nodeId: string): Promise<NodeSystemInfo> {
  await connectToNode(nodeId);

  try {
    // Batch multiple commands in one SSH exec for efficiency
    const script = `
echo "===OS==="
cat /etc/os-release 2>/dev/null | grep PRETTY_NAME | cut -d'"' -f2
echo "===KERNEL==="
uname -r
echo "===HOSTNAME==="
hostname
echo "===CPU_CORES==="
nproc
echo "===UPTIME==="
cat /proc/uptime | awk '{print $1}'
echo "===LOADAVG==="
cat /proc/loadavg | awk '{print $1, $2, $3}'
echo "===MEMORY==="
free -m | awk '/Mem:/{print $2, $3}'
echo "===DISK==="
df -BG --total 2>/dev/null | awk '/total/{gsub("G",""); print $2, $3}'
echo "===CPU_USAGE==="
top -bn1 | grep "Cpu(s)" | awk '{print $2}' 2>/dev/null || echo "0"
`.trim();

    const output = await sshPool.exec(nodeId, script);
    return parseSystemInfo(output);
  } finally {
    sshPool.releaseConnection(nodeId);
  }
}

// ============================================================
// Helpers
// ============================================================

function sanitizeId(id: string): string {
  // Only allow alphanumeric, dash, underscore, dot (Docker container IDs/names)
  if (!/^[a-zA-Z0-9_.\-]+$/.test(id)) {
    throw new Error("Invalid container ID format");
  }
  return id;
}

function parsePorts(portsStr: string): DockerPort[] {
  if (!portsStr) return [];

  return portsStr.split(",").map((p) => {
    const trimmed = p.trim();
    // Format: "0.0.0.0:8080->80/tcp" or "80/tcp"
    const match = trimmed.match(
      /(?:[\d.]+:)?(\d+)->(\d+)\/(\w+)/
    );
    if (match) {
      return {
        host: parseInt(match[1], 10),
        container: parseInt(match[2], 10),
        protocol: match[3],
      };
    }
    const simpleMatch = trimmed.match(/(\d+)\/(\w+)/);
    if (simpleMatch) {
      return {
        host: null,
        container: parseInt(simpleMatch[1], 10),
        protocol: simpleMatch[2],
      };
    }
    return { host: null, container: 0, protocol: "tcp" };
  });
}

function parseLabels(labelsStr: string): Record<string, string> {
  if (!labelsStr) return {};

  const labels: Record<string, string> = {};
  for (const pair of labelsStr.split(",")) {
    const [key, ...rest] = pair.split("=");
    if (key) {
      labels[key.trim()] = rest.join("=").trim();
    }
  }
  return labels;
}

function parseSystemInfo(output: string): NodeSystemInfo {
  const section = (name: string): string => {
    const regex = new RegExp(`===${name}===\\n(.+?)(?:\\n===|$)`, "s");
    const match = output.match(regex);
    return match?.[1]?.trim() || "";
  };

  const memParts = section("MEMORY").split(" ");
  const totalRamMb = parseInt(memParts[0] || "0", 10);
  const ramUsedMb = parseInt(memParts[1] || "0", 10);

  const diskParts = section("DISK").split(" ");
  const totalDiskGb = parseInt(diskParts[0] || "0", 10);
  const diskUsedGb = parseInt(diskParts[1] || "0", 10);

  const loadParts = section("LOADAVG").split(" ");

  return {
    os: section("OS") || "Unknown",
    kernel: section("KERNEL"),
    hostname: section("HOSTNAME"),
    cpuCores: parseInt(section("CPU_CORES") || "1", 10),
    totalRamMb,
    totalDiskGb,
    uptime: Math.floor(parseFloat(section("UPTIME") || "0")),
    loadAvg: [
      parseFloat(loadParts[0] || "0"),
      parseFloat(loadParts[1] || "0"),
      parseFloat(loadParts[2] || "0"),
    ],
    cpuUsage: parseFloat(section("CPU_USAGE") || "0"),
    ramUsage: totalRamMb > 0 ? (ramUsedMb / totalRamMb) * 100 : 0,
    ramUsedMb,
    diskUsage: totalDiskGb > 0 ? (diskUsedGb / totalDiskGb) * 100 : 0,
    diskUsedGb,
  };
}
