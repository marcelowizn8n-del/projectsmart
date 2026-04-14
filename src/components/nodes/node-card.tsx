"use client";

import Link from "next/link";
import { Server, Activity, HardDrive, Cpu, MemoryStick } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { VpsNode } from "@/types";

interface NodeCardProps {
  node: VpsNode;
}

export function NodeCard({ node }: NodeCardProps) {
  const isOnline = node.isActive && node.lastSeenAt;
  const lastSeen = node.lastSeenAt
    ? new Date(node.lastSeenAt).toLocaleString("pt-BR")
    : "Nunca";

  return (
    <Link href={`/nodes/${node.id}`}>
      <Card className="transition-colors hover:border-primary/50">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="h-4 w-4" />
            {node.name}
          </CardTitle>
          <Badge variant={isOnline ? "success" : "destructive"}>
            {isOnline ? "Online" : "Offline"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5" />
                Host
              </span>
              <span className="font-mono text-foreground">
                {node.host}:{node.sshPort}
              </span>
            </div>

            {node.os && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="h-3.5 w-3.5" />
                  OS
                </span>
                <span className="text-foreground">{node.os}</span>
              </div>
            )}

            {node.totalCpuCores && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5" />
                  CPU
                </span>
                <span className="text-foreground">
                  {node.totalCpuCores} cores
                </span>
              </div>
            )}

            {node.totalRamMb && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <MemoryStick className="h-3.5 w-3.5" />
                  RAM
                </span>
                <span className="text-foreground">
                  {(node.totalRamMb / 1024).toFixed(1)} GB
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-border pt-2">
              <span>Provedor</span>
              <span className="text-foreground">
                {node.provider || "N/A"}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span>Visto em</span>
              <span className="text-xs text-foreground">{lastSeen}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
