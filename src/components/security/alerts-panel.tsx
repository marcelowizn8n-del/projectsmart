"use client";

import { useState } from "react";
import {
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

interface AlertsPanelProps {
  alerts: Alert[];
  onAcknowledge: (id: string) => void;
  loading: boolean;
}

const severityConfig = {
  critical: {
    icon: AlertCircle,
    color: "text-destructive",
    bg: "bg-destructive/10 border-destructive/30",
    badge: "destructive" as const,
  },
  warning: {
    icon: AlertTriangle,
    color: "text-warning",
    bg: "bg-warning/10 border-warning/30",
    badge: "warning" as const,
  },
  info: {
    icon: Info,
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/30",
    badge: "outline" as const,
  },
};

export function AlertsPanel({
  alerts,
  onAcknowledge,
  loading,
}: AlertsPanelProps) {
  const [acknowledging, setAcknowledging] = useState<string | null>(null);

  async function handleAck(id: string) {
    setAcknowledging(id);
    await onAcknowledge(id);
    setAcknowledging(null);
  }

  const pending = alerts.filter((a) => !a.acknowledged);
  const acknowledged = alerts.filter((a) => a.acknowledged);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Alertas
          </span>
          {pending.length > 0 && (
            <Badge variant="destructive">{pending.length} pendentes</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-success" />
            <p className="mt-2 text-sm text-muted-foreground">
              Nenhum alerta ativo
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {pending.map((alert) => {
              const config = severityConfig[alert.severity];
              const Icon = config.icon;

              return (
                <div
                  key={alert.id}
                  className={`flex items-start gap-3 rounded-lg border p-3 ${config.bg}`}
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${config.color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {alert.title}
                      </p>
                      <Badge variant={config.badge} className="text-[10px]">
                        {alert.severity}
                      </Badge>
                    </div>
                    {alert.message && (
                      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                        {alert.message}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span>{alert.source}</span>
                      <span>&middot;</span>
                      <span>
                        {new Date(alert.createdAt).toLocaleString("pt-BR")}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-xs"
                    onClick={() => handleAck(alert.id)}
                    disabled={acknowledging === alert.id}
                  >
                    {acknowledging === alert.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    Ack
                  </Button>
                </div>
              );
            })}

            {acknowledged.length > 0 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                  {acknowledged.length} alertas reconhecidos
                </summary>
                <div className="mt-2 space-y-1">
                  {acknowledged.map((alert) => (
                    <div
                      key={alert.id}
                      className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-muted-foreground"
                    >
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      <span className="flex-1 truncate">{alert.title}</span>
                      <span>
                        {new Date(alert.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
