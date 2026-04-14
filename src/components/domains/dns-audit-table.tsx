"use client";

import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Mail,
  Shield,
  Key,
  FileCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface DNSResult {
  domain: string;
  score: number;
  mx: { found: boolean; records: { exchange: string; priority: number }[] };
  spf: {
    found: boolean;
    record: string | null;
    lookupCount: number;
    valid: boolean;
    errors: string[];
  };
  dkim: {
    found: boolean;
    selectors: { selector: string; found: boolean }[];
  };
  dmarc: {
    found: boolean;
    record: string | null;
    policy: string | null;
    percentage: number | null;
  };
}

interface DNSAuditTableProps {
  result: DNSResult | null;
  loading: boolean;
}

function StatusIcon({ ok }: { ok: boolean }) {
  return ok ? (
    <CheckCircle2 className="h-4 w-4 text-success" />
  ) : (
    <XCircle className="h-4 w-4 text-destructive" />
  );
}

function ScoreBadge({ score }: { score: number }) {
  const variant =
    score >= 80 ? "success" : score >= 50 ? "warning" : "destructive";
  return <Badge variant={variant}>{score}/100</Badge>;
}

export function DNSAuditTable({ result, loading }: DNSAuditTableProps) {
  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
          <span className="ml-2 text-sm text-muted-foreground">
            Auditando DNS...
          </span>
        </CardContent>
      </Card>
    );
  }

  if (!result) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span>Auditoria DNS - {result.domain}</span>
          <ScoreBadge score={result.score} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* MX Records */}
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm text-foreground">
                MX Records
              </span>
              <StatusIcon ok={result.mx.found} />
            </div>
            {result.mx.found ? (
              <div className="space-y-1">
                {result.mx.records.map((r) => (
                  <p
                    key={r.exchange}
                    className="text-xs font-mono text-muted-foreground"
                  >
                    {r.priority} {r.exchange}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-destructive">
                Nenhum registro MX encontrado
              </p>
            )}
          </div>

          {/* SPF */}
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm text-foreground">SPF</span>
              <StatusIcon ok={result.spf.found && result.spf.valid} />
              {result.spf.found && (
                <Badge
                  variant={
                    result.spf.lookupCount > 10 ? "destructive" : "outline"
                  }
                  className="text-[10px]"
                >
                  {result.spf.lookupCount}/10 lookups
                </Badge>
              )}
            </div>
            {result.spf.record && (
              <p className="text-xs font-mono text-muted-foreground break-all">
                {result.spf.record}
              </p>
            )}
            {result.spf.errors.length > 0 && (
              <div className="mt-2 space-y-1">
                {result.spf.errors.map((err, i) => (
                  <p
                    key={i}
                    className="flex items-center gap-1 text-xs text-warning"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {err}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* DKIM */}
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Key className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm text-foreground">DKIM</span>
              <StatusIcon ok={result.dkim.found} />
            </div>
            <div className="flex flex-wrap gap-1">
              {result.dkim.selectors.map((s) => (
                <Badge
                  key={s.selector}
                  variant={s.found ? "success" : "outline"}
                  className="text-[10px]"
                >
                  {s.selector}: {s.found ? "OK" : "N/A"}
                </Badge>
              ))}
            </div>
          </div>

          {/* DMARC */}
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <FileCheck className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm text-foreground">
                DMARC
              </span>
              <StatusIcon ok={result.dmarc.found} />
              {result.dmarc.policy && (
                <Badge
                  variant={
                    result.dmarc.policy === "reject"
                      ? "success"
                      : result.dmarc.policy === "quarantine"
                      ? "warning"
                      : "outline"
                  }
                  className="text-[10px]"
                >
                  p={result.dmarc.policy}
                </Badge>
              )}
            </div>
            {result.dmarc.record && (
              <p className="text-xs font-mono text-muted-foreground break-all">
                {result.dmarc.record}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
