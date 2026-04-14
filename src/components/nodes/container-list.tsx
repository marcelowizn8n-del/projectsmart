"use client";

import { useState } from "react";
import {
  Box,
  Play,
  Square,
  RotateCw,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DockerContainer } from "@/lib/docker";

interface ContainerListProps {
  nodeId: string;
  containers: DockerContainer[];
  onRefresh: () => void;
}

export function ContainerList({
  nodeId,
  containers,
  onRefresh,
}: ContainerListProps) {
  const [loading, setLoading] = useState<string | null>(null);

  async function handleAction(
    containerId: string,
    action: "start" | "stop" | "restart"
  ) {
    setLoading(`${containerId}-${action}`);
    try {
      const res = await fetch(`/api/nodes/${nodeId}/containers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ containerId, action }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(`Erro: ${data.error}`);
        return;
      }

      onRefresh();
    } finally {
      setLoading(null);
    }
  }

  if (containers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12">
        <Box className="h-8 w-8 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          Nenhum container encontrado neste node
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">
              Container
            </th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">
              Imagem
            </th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">
              Status
            </th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">
              Portas
            </th>
            <th className="px-4 py-3 text-right font-medium text-muted-foreground">
              Acoes
            </th>
          </tr>
        </thead>
        <tbody>
          {containers.map((container) => (
            <tr
              key={container.id}
              className="border-b border-border last:border-0"
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-foreground">
                    {container.name}
                  </span>
                </div>
                <span className="ml-6 text-xs font-mono text-muted-foreground">
                  {container.id.slice(0, 12)}
                </span>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {container.image}
              </td>
              <td className="px-4 py-3">
                <Badge
                  variant={
                    container.state === "running" ? "success" : "destructive"
                  }
                >
                  {container.state}
                </Badge>
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground">
                {container.ports
                  .filter((p) => p.host)
                  .map((p) => `${p.host}:${p.container}/${p.protocol}`)
                  .join(", ") || "-"}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  {container.state !== "running" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleAction(container.id, "start")}
                      disabled={loading !== null}
                      title="Iniciar"
                    >
                      {loading === `${container.id}-start` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4 text-success" />
                      )}
                    </Button>
                  )}
                  {container.state === "running" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleAction(container.id, "stop")}
                      disabled={loading !== null}
                      title="Parar"
                    >
                      {loading === `${container.id}-stop` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Square className="h-4 w-4 text-destructive" />
                      )}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleAction(container.id, "restart")}
                    disabled={loading !== null}
                    title="Reiniciar"
                  >
                    {loading === `${container.id}-restart` ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCw className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
