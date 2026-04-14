"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Server,
  Cpu,
  MemoryStick,
  HardDrive,
  Clock,
  RefreshCw,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ContainerList } from "@/components/nodes/container-list";
import type { VpsNode } from "@/types";
import type { DockerContainer } from "@/lib/docker";

interface SystemInfo {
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

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${mins}m`;
}

function UsageBar({ value, label }: { value: number; label: string }) {
  const color =
    value > 90
      ? "bg-destructive"
      : value > 70
      ? "bg-warning"
      : "bg-success";

  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium text-foreground">
          {value.toFixed(1)}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all ${color}`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    </div>
  );
}

export default function NodeDetailPage() {
  const params = useParams();
  const nodeId = params.id as string;

  const [node, setNode] = useState<VpsNode | null>(null);
  const [health, setHealth] = useState<SystemInfo | null>(null);
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const [nodeRes, containersRes] = await Promise.all([
          fetch(`/api/nodes/${nodeId}`),
          fetch(`/api/nodes/${nodeId}/containers`),
        ]);

        if (nodeRes.ok) {
          setNode(await nodeRes.json());
        } else {
          setError("Node nao encontrado");
          return;
        }

        if (containersRes.ok) {
          setContainers(await containersRes.json());
        }

        // Health check (may fail if SSH not configured)
        try {
          const healthRes = await fetch(`/api/nodes/${nodeId}/health`);
          if (healthRes.ok) {
            setHealth(await healthRes.json());
          }
        } catch {
          // Health check is optional
        }
      } catch {
        setError("Erro ao carregar dados do node");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [nodeId]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !node) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <p className="text-destructive">{error || "Node nao encontrado"}</p>
        <Link
          href="/nodes"
          className="mt-4 text-sm text-muted-foreground hover:text-foreground"
        >
          Voltar para Nodes
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/nodes"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">
                {node.name}
              </h1>
              <Badge variant={node.isActive ? "success" : "destructive"}>
                {node.isActive ? "Online" : "Offline"}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm font-mono text-muted-foreground">
              {node.host}:{node.sshPort} &middot; {node.provider || "N/A"}{" "}
              {node.region && `(${node.region})`}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => fetchData(true)}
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

      {/* Metrics cards */}
      {health && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Cpu className="h-4 w-4" />
                CPU
              </CardTitle>
            </CardHeader>
            <CardContent>
              <UsageBar value={health.cpuUsage} label={`${health.cpuCores} cores`} />
              <p className="mt-1 text-xs text-muted-foreground">
                Load: {health.loadAvg.map((v) => v.toFixed(2)).join(" / ")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <MemoryStick className="h-4 w-4" />
                Memoria
              </CardTitle>
            </CardHeader>
            <CardContent>
              <UsageBar
                value={health.ramUsage}
                label={`${health.ramUsedMb} / ${health.totalRamMb} MB`}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <HardDrive className="h-4 w-4" />
                Disco
              </CardTitle>
            </CardHeader>
            <CardContent>
              <UsageBar
                value={health.diskUsage}
                label={`${health.diskUsedGb} / ${health.totalDiskGb} GB`}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Clock className="h-4 w-4" />
                Uptime
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">
                {formatUptime(health.uptime)}
              </p>
              <p className="text-xs text-muted-foreground">
                {health.os} &middot; {health.kernel}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Containers */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Containers ({containers.length})
        </h2>
        <ContainerList
          nodeId={nodeId}
          containers={containers}
          onRefresh={() => fetchData(true)}
        />
      </div>
    </div>
  );
}
