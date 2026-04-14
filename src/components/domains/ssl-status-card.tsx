"use client";

import { ShieldCheck, ShieldAlert, ShieldX, Clock, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SSLResult {
  valid: boolean;
  issuer: string;
  subject: string;
  expiresAt: string;
  daysRemaining: number;
  protocol: string;
  cipher: string;
  error?: string;
}

interface SSLStatusCardProps {
  domain: string;
  result: SSLResult | null;
  loading: boolean;
}

export function SSLStatusCard({ domain, result, loading }: SSLStatusCardProps) {
  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
          <span className="ml-2 text-sm text-muted-foreground">
            Verificando SSL de {domain}...
          </span>
        </CardContent>
      </Card>
    );
  }

  if (!result) return null;

  const StatusIcon = result.valid
    ? result.daysRemaining <= 14
      ? ShieldAlert
      : ShieldCheck
    : ShieldX;

  const statusColor = result.valid
    ? result.daysRemaining <= 7
      ? "text-destructive"
      : result.daysRemaining <= 14
      ? "text-warning"
      : result.daysRemaining <= 30
      ? "text-chart-4"
      : "text-success"
    : "text-destructive";

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            {domain}
          </span>
          <Badge variant={result.valid ? "success" : "destructive"}>
            {result.valid ? "Valido" : "Invalido"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {result.error ? (
          <p className="text-sm text-destructive">{result.error}</p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <StatusIcon className={`h-10 w-10 ${statusColor}`} />
              <div>
                <p className={`text-2xl font-bold ${statusColor}`}>
                  {result.daysRemaining} dias
                </p>
                <p className="text-xs text-muted-foreground">ate expirar</p>
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Emissor</span>
                <span className="text-foreground truncate max-w-[200px]">
                  {result.issuer}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Expira em</span>
                <span className="text-foreground">
                  {new Date(result.expiresAt).toLocaleDateString("pt-BR")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Protocolo</span>
                <span className="font-mono text-xs text-foreground">
                  {result.protocol}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cifra</span>
                <span className="font-mono text-xs text-foreground">
                  {result.cipher}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
