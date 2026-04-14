const PROMETHEUS_URL = process.env.PROMETHEUS_URL || "http://localhost:9090";

export interface PrometheusQueryResult {
  metric: Record<string, string>;
  values: [number, string][]; // [timestamp, value]
}

export interface PrometheusInstantResult {
  metric: Record<string, string>;
  value: [number, string]; // [timestamp, value]
}

/**
 * Execute a PromQL range query (time-series data for charts).
 */
export async function queryRange(
  query: string,
  start: Date,
  end: Date,
  step = "60s"
): Promise<PrometheusQueryResult[]> {
  const params = new URLSearchParams({
    query,
    start: (start.getTime() / 1000).toString(),
    end: (end.getTime() / 1000).toString(),
    step,
  });

  const res = await fetch(`${PROMETHEUS_URL}/api/v1/query_range?${params}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Prometheus query failed: ${res.statusText}`);
  }

  const data = await res.json();

  if (data.status !== "success") {
    throw new Error(`Prometheus error: ${data.error || "unknown"}`);
  }

  return data.data.result as PrometheusQueryResult[];
}

/**
 * Execute a PromQL instant query (latest value).
 */
export async function queryInstant(
  query: string
): Promise<PrometheusInstantResult[]> {
  const params = new URLSearchParams({ query });

  const res = await fetch(`${PROMETHEUS_URL}/api/v1/query?${params}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Prometheus query failed: ${res.statusText}`);
  }

  const data = await res.json();

  if (data.status !== "success") {
    throw new Error(`Prometheus error: ${data.error || "unknown"}`);
  }

  return data.data.result as PrometheusInstantResult[];
}

// ============================================================
// Pre-built queries for common node_exporter metrics
// ============================================================

export const promQueries = {
  /** CPU usage percentage per instance (1 - idle) */
  cpuUsage: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `100 - (avg by(instance)(rate(node_cpu_seconds_total{mode="idle"${instance ? `,instance="${instance}"` : ""}}[5m])) * 100)`;
  },

  /** Memory usage percentage */
  ramUsage: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `(1 - (node_memory_MemAvailable_bytes${filter} / node_memory_MemTotal_bytes${filter})) * 100`;
  },

  /** Disk usage percentage */
  diskUsage: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `(1 - (node_filesystem_avail_bytes${filter}{mountpoint="/"} / node_filesystem_size_bytes${filter}{mountpoint="/"})) * 100`;
  },

  /** Network received bytes rate (bytes/sec) */
  networkIn: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `rate(node_network_receive_bytes_total${filter}{device!~"lo|veth.*|docker.*|br-.*"}[5m])`;
  },

  /** Network transmitted bytes rate (bytes/sec) */
  networkOut: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `rate(node_network_transmit_bytes_total${filter}{device!~"lo|veth.*|docker.*|br-.*"}[5m])`;
  },

  /** System load average 1m */
  loadAvg: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `node_load1${filter}`;
  },

  /** Node uptime in seconds */
  uptime: (instance?: string) => {
    const filter = instance ? `{instance="${instance}"}` : "";
    return `time() - node_boot_time_seconds${filter}`;
  },
};
