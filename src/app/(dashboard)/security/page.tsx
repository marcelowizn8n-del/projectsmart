"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Shield,
  RefreshCw,
  Loader2,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertsPanel } from "@/components/security/alerts-panel";
import { AuditLogTable } from "@/components/security/audit-log-table";

interface Alert {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  message: string | null;
  source: string;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  createdAt: string;
}

interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  resource: string;
  resourceId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export default function SecurityPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logsOffset, setLogsOffset] = useState(0);
  const [hasMoreLogs, setHasMoreLogs] = useState(true);
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");

  const LOGS_LIMIT = 50;

  const fetchAlerts = useCallback(async () => {
    setAlertsLoading(true);
    try {
      const res = await fetch("/api/alerts?limit=100");
      if (res.ok) setAlerts(await res.json());
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(
    async (offset = 0, append = false) => {
      setLogsLoading(true);
      try {
        const params = new URLSearchParams({
          limit: String(LOGS_LIMIT),
          offset: String(offset),
        });
        if (actionFilter) params.set("action", actionFilter);
        if (resourceFilter) params.set("resource", resourceFilter);

        const res = await fetch(`/api/audit-logs?${params}`);
        if (res.ok) {
          const data = await res.json();
          setAuditLogs((prev) => (append ? [...prev, ...data] : data));
          setHasMoreLogs(data.length === LOGS_LIMIT);
          setLogsOffset(offset + data.length);
        }
      } finally {
        setLogsLoading(false);
      }
    },
    [actionFilter, resourceFilter]
  );

  useEffect(() => {
    fetchAlerts();
    fetchLogs();
  }, [fetchAlerts, fetchLogs]);

  async function handleAcknowledge(alertId: string) {
    const res = await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: alertId }),
    });

    if (res.ok) {
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? {
                ...a,
                acknowledged: true,
                acknowledgedAt: new Date().toISOString(),
              }
            : a
        )
      );
    }
  }

  function handleLoadMore() {
    fetchLogs(logsOffset, true);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([fetchAlerts(), fetchLogs()]);
    setRefreshing(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <Shield className="h-6 w-6" />
            Seguranca
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Alertas de seguranca e logs de auditoria
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleRefresh}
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

      {/* Alerts */}
      <AlertsPanel
        alerts={alerts}
        onAcknowledge={handleAcknowledge}
        loading={alertsLoading}
      />

      {/* Audit log filters */}
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setLogsOffset(0);
          }}
          className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Todas acoes</option>
          <option value="create">Create</option>
          <option value="update">Update</option>
          <option value="delete">Delete</option>
          <option value="login">Login</option>
          <option value="login_failed">Login Failed</option>
          <option value="ssh_connect">SSH Connect</option>
          <option value="container_start">Container Start</option>
          <option value="container_stop">Container Stop</option>
          <option value="container_restart">Container Restart</option>
        </select>

        <select
          value={resourceFilter}
          onChange={(e) => {
            setResourceFilter(e.target.value);
            setLogsOffset(0);
          }}
          className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Todos recursos</option>
          <option value="project">Projetos</option>
          <option value="vps_node">Nodes</option>
          <option value="task">Tasks</option>
          <option value="container">Containers</option>
        </select>
      </div>

      {/* Audit logs */}
      <AuditLogTable
        logs={auditLogs}
        loading={logsLoading}
        onLoadMore={handleLoadMore}
        hasMore={hasMoreLogs}
      />
    </div>
  );
}
