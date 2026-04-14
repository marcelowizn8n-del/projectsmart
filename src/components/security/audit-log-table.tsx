"use client";

import { useState } from "react";
import {
  FileText,
  ChevronDown,
  ChevronRight,
  User,
  Globe,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AuditLogEntry {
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

interface AuditLogTableProps {
  logs: AuditLogEntry[];
  loading: boolean;
  onLoadMore: () => void;
  hasMore: boolean;
}

const actionColors: Record<string, string> = {
  create: "bg-success/20 text-success",
  update: "bg-blue-400/20 text-blue-400",
  delete: "bg-destructive/20 text-destructive",
  login: "bg-purple-400/20 text-purple-400",
  login_failed: "bg-destructive/20 text-destructive",
  "2fa_setup": "bg-warning/20 text-warning",
  "2fa_verify": "bg-success/20 text-success",
  ssh_connect: "bg-cyan-400/20 text-cyan-400",
  container_start: "bg-success/20 text-success",
  container_stop: "bg-warning/20 text-warning",
  container_restart: "bg-blue-400/20 text-blue-400",
};

export function AuditLogTable({
  logs,
  loading,
  onLoadMore,
  hasMore,
}: AuditLogTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-4 w-4" />
          Logs de Auditoria
        </CardTitle>
      </CardHeader>
      <CardContent>
        {logs.length === 0 && !loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum log de auditoria encontrado
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="w-8 px-2 py-2.5"></th>
                  <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">
                    Data/Hora
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">
                    Acao
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">
                    Recurso
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">
                    IP
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  return (
                    <tr key={log.id} className="group">
                      <td colSpan={5} className="p-0">
                        <div
                          className="flex cursor-pointer items-center border-b border-border hover:bg-muted/30"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : log.id)
                          }
                        >
                          <div className="w-8 px-2 py-2.5">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex-1 px-3 py-2.5 text-xs text-muted-foreground">
                            {new Date(log.createdAt).toLocaleString("pt-BR")}
                          </div>
                          <div className="flex-1 px-3 py-2.5">
                            <span
                              className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                actionColors[log.action] ||
                                "bg-muted text-foreground"
                              }`}
                            >
                              {log.action}
                            </span>
                          </div>
                          <div className="flex-1 px-3 py-2.5 text-xs text-foreground">
                            {log.resource}
                            {log.resourceId && (
                              <span className="ml-1 font-mono text-muted-foreground">
                                {log.resourceId.slice(0, 8)}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 px-3 py-2.5 font-mono text-xs text-muted-foreground">
                            {log.ipAddress || "-"}
                          </div>
                        </div>

                        {/* Expanded details */}
                        {isExpanded && log.details && (
                          <div className="border-b border-border bg-muted/20 px-10 py-3">
                            <pre className="max-h-40 overflow-auto rounded bg-background p-3 text-xs text-muted-foreground">
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                            {log.userAgent && (
                              <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
                                <Globe className="h-3 w-3" />
                                {log.userAgent}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <button
            onClick={onLoadMore}
            disabled={loading}
            className="mt-3 w-full rounded-lg border border-border py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {loading ? "Carregando..." : "Carregar mais"}
          </button>
        )}
      </CardContent>
    </Card>
  );
}
