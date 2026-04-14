"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Activity,
  Server,
  RefreshCw,
  Loader2,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/metrics/stat-card";
import { TimeSeriesChart, type TimeSeriesData } from "@/components/metrics/time-series-chart";
import { db } from "@/lib/db";

interface MetricResponse {
  type: string;
  data: {
    metric: Record<string, string>;
    values: [number, string][];
  }[];
}

export default function MetricsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hours, setHours] = useState(1);
  const [cpuData, setCpuData] = useState<TimeSeriesData[]>([]);
  const [ramData, setRamData] = useState<TimeSeriesData[]>([]);
  const [diskData, setDiskData] = useState<TimeSeriesData[]>([]);
  const [networkInData, setNetworkInData] = useState<TimeSeriesData[]>([]);
  const [networkOutData, setNetworkOutData] = useState<TimeSeriesData[]>([]);
  const [loadData, setLoadData] = useState<TimeSeriesData[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Latest values for stat cards
  const [latestCpu, setLatestCpu] = useState<number | null>(null);
  const [latestRam, setLatestRam] = useState<number | null>(null);
  const [latestDisk, setLatestDisk] = useState<number | null>(null);
  const [nodeCount, setNodeCount] = useState(0);

  const colors = [
    "#3b82f6", // blue
    "#10b981", // green
    "#f59e0b", // amber
    "#ef4444", // red
    "#8b5cf6", // violet
    "#ec4899", // pink
  ];

  const fetchMetrics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const types = ["cpu", "ram", "disk", "network_in", "network_out", "load"];

        const results = await Promise.allSettled(
          types.map((type) =>
            fetch(`/api/metrics/prometheus?type=${type}&hours=${hours}`)
              .then((r) => (r.ok ? r.json() : null))
          )
        );

        const [cpu, ram, disk, netIn, netOut, load] = results.map((r) =>
          r.status === "fulfilled" ? r.value : null
        );

        const toSeries = (
          resp: MetricResponse | null,
          labelKey = "instance"
        ): TimeSeriesData[] => {
          if (!resp?.data) return [];
          return resp.data.map((d, i) => ({
            name: d.metric[labelKey] || `Node ${i + 1}`,
            values: d.values,
            color: colors[i % colors.length],
          }));
        };

        setCpuData(toSeries(cpu));
        setRamData(toSeries(ram));
        setDiskData(toSeries(disk));
        setNetworkInData(toSeries(netIn));
        setNetworkOutData(toSeries(netOut));
        setLoadData(toSeries(load));

        // Extract latest values
        if (cpu?.data?.[0]?.values?.length) {
          const vals = cpu.data[0].values;
          setLatestCpu(parseFloat(vals[vals.length - 1][1]));
        }
        if (ram?.data?.[0]?.values?.length) {
          const vals = ram.data[0].values;
          setLatestRam(parseFloat(vals[vals.length - 1][1]));
        }
        if (disk?.data?.[0]?.values?.length) {
          const vals = disk.data[0].values;
          setLatestDisk(parseFloat(vals[vals.length - 1][1]));
        }

        // Count unique instances
        const instances = new Set<string>();
        for (const resp of [cpu, ram]) {
          if (resp?.data) {
            for (const d of resp.data) {
              if (d.metric.instance) instances.add(d.metric.instance);
            }
          }
        }
        setNodeCount(instances.size);
      } catch (err) {
        setError(
          "Nao foi possivel conectar ao Prometheus. Verifique se PROMETHEUS_URL esta configurado."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [hours]
  );

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  // Auto-refresh every 30s
  useEffect(() => {
    const interval = setInterval(() => fetchMetrics(true), 30000);
    return () => clearInterval(interval);
  }, [fetchMetrics]);

  function getVariant(value: number | null): "success" | "warning" | "danger" | "default" {
    if (value === null) return "default";
    if (value > 90) return "danger";
    if (value > 70) return "warning";
    return "success";
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Metricas</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Observabilidade em tempo real dos seus nodes
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Time range selector */}
          <select
            value={hours}
            onChange={(e) => setHours(parseInt(e.target.value, 10))}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value={1}>Ultima 1h</option>
            <option value={3}>Ultimas 3h</option>
            <option value={6}>Ultimas 6h</option>
            <option value={12}>Ultimas 12h</option>
            <option value={24}>Ultimas 24h</option>
          </select>

          <Button
            variant="outline"
            onClick={() => fetchMetrics(true)}
            disabled={refreshing}
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Atualizar
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
          {error}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="CPU Media"
          value={latestCpu !== null ? `${latestCpu.toFixed(1)}%` : "N/A"}
          icon={Cpu}
          variant={getVariant(latestCpu)}
        />
        <StatCard
          title="RAM Media"
          value={latestRam !== null ? `${latestRam.toFixed(1)}%` : "N/A"}
          icon={MemoryStick}
          variant={getVariant(latestRam)}
        />
        <StatCard
          title="Disco Medio"
          value={latestDisk !== null ? `${latestDisk.toFixed(1)}%` : "N/A"}
          icon={HardDrive}
          variant={getVariant(latestDisk)}
        />
        <StatCard
          title="Nodes Ativos"
          value={nodeCount > 0 ? String(nodeCount) : "N/A"}
          icon={Server}
          subtitle="Monitorados via Prometheus"
        />
      </div>

      {/* Charts grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TimeSeriesChart
            title="CPU Usage"
            series={cpuData}
            yAxisLabel="%"
            yAxisMax={100}
          />
          <TimeSeriesChart
            title="RAM Usage"
            series={ramData}
            yAxisLabel="%"
            yAxisMax={100}
          />
          <TimeSeriesChart
            title="Disk Usage"
            series={diskData}
            yAxisLabel="%"
            yAxisMax={100}
          />
          <TimeSeriesChart
            title="Load Average (1m)"
            series={loadData}
            yAxisLabel=""
          />
          <TimeSeriesChart
            title="Network IN"
            subtitle="bytes/sec"
            series={networkInData}
            yAxisLabel=""
            formatValue={(v) =>
              v >= 1e6
                ? `${(v / 1e6).toFixed(1)} MB/s`
                : v >= 1e3
                ? `${(v / 1e3).toFixed(1)} KB/s`
                : `${v.toFixed(0)} B/s`
            }
          />
          <TimeSeriesChart
            title="Network OUT"
            subtitle="bytes/sec"
            series={networkOutData}
            yAxisLabel=""
            formatValue={(v) =>
              v >= 1e6
                ? `${(v / 1e6).toFixed(1)} MB/s`
                : v >= 1e3
                ? `${(v / 1e3).toFixed(1)} KB/s`
                : `${v.toFixed(0)} B/s`
            }
          />
        </div>
      )}
    </div>
  );
}
