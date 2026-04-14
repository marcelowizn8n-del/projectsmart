"use client";

import { useState } from "react";
import { Globe, Search, Loader2, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SSLStatusCard } from "@/components/domains/ssl-status-card";
import { DNSAuditTable } from "@/components/domains/dns-audit-table";

interface StackResult {
  domain: string;
  technologies: {
    name: string;
    category: string;
    confidence: string;
    evidence: string;
  }[];
  server: string | null;
  poweredBy: string | null;
  statusCode: number;
  responseTimeMs: number;
}

export default function DomainsPage() {
  const [domain, setDomain] = useState("");
  const [sslResult, setSSLResult] = useState<Record<string, unknown> | null>(null);
  const [dnsResult, setDnsResult] = useState<Record<string, unknown> | null>(null);
  const [stackResult, setStackResult] = useState<StackResult | null>(null);
  const [sslLoading, setSSLLoading] = useState(false);
  const [dnsLoading, setDnsLoading] = useState(false);
  const [stackLoading, setStackLoading] = useState(false);

  async function handleCheck() {
    const d = domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!d) return;

    // Run all checks in parallel
    setSSLLoading(true);
    setDnsLoading(true);
    setStackLoading(true);
    setSSLResult(null);
    setDnsResult(null);
    setStackResult(null);

    const headers = { "Content-Type": "application/json" };

    // SSL Check
    fetch("/api/domains/ssl-check", {
      method: "POST",
      headers,
      body: JSON.stringify({ domain: d }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(setSSLResult)
      .finally(() => setSSLLoading(false));

    // DNS Audit
    fetch("/api/domains/dns-audit", {
      method: "POST",
      headers,
      body: JSON.stringify({ domain: d }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(setDnsResult)
      .finally(() => setDnsLoading(false));

    // Stack Detection
    fetch("/api/detect-stack", {
      method: "POST",
      headers,
      body: JSON.stringify({ domain: d }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(setStackResult)
      .finally(() => setStackLoading(false));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dominios</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Governanca SSL/TLS, auditoria DNS e deteccao de stack
        </p>
      </div>

      {/* Domain input */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCheck()}
            placeholder="exemplo.com.br"
            className="w-full rounded-lg border border-input bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <Button
          onClick={handleCheck}
          disabled={!domain.trim() || (sslLoading && dnsLoading)}
        >
          <Search className="h-4 w-4" />
          Verificar
        </Button>
      </div>

      {/* Results */}
      {(sslResult || sslLoading || dnsResult || dnsLoading || stackResult || stackLoading) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* SSL */}
          <SSLStatusCard
            domain={domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "")}
            result={sslResult as Parameters<typeof SSLStatusCard>[0]["result"]}
            loading={sslLoading}
          />

          {/* Stack Detection */}
          {(stackResult || stackLoading) && (
            <Card>
              {stackLoading ? (
                <CardContent className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">
                    Detectando tech stack...
                  </span>
                </CardContent>
              ) : stackResult ? (
                <>
                  <div className="flex items-center justify-between border-b border-border px-6 py-4">
                    <div className="flex items-center gap-2 text-base font-semibold">
                      <Scan className="h-4 w-4" />
                      Tech Stack
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline">
                        {stackResult.statusCode}
                      </Badge>
                      <span>{stackResult.responseTimeMs}ms</span>
                    </div>
                  </div>
                  <CardContent className="pt-4">
                    {stackResult.technologies.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Nenhuma tecnologia detectada
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {stackResult.technologies.map((tech) => (
                          <div
                            key={tech.name}
                            className="rounded-lg border border-border px-3 py-1.5"
                            title={tech.evidence}
                          >
                            <span className="text-sm font-medium text-foreground">
                              {tech.name}
                            </span>
                            <span className="ml-1.5 text-[10px] text-muted-foreground">
                              {tech.category}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(stackResult.server || stackResult.poweredBy) && (
                      <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                        {stackResult.server && (
                          <p>
                            Server:{" "}
                            <span className="font-mono text-foreground">
                              {stackResult.server}
                            </span>
                          </p>
                        )}
                        {stackResult.poweredBy && (
                          <p>
                            X-Powered-By:{" "}
                            <span className="font-mono text-foreground">
                              {stackResult.poweredBy}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </>
              ) : null}
            </Card>
          )}

          {/* DNS Audit - full width */}
          <div className="lg:col-span-2">
            <DNSAuditTable
              result={dnsResult as Parameters<typeof DNSAuditTable>[0]["result"]}
              loading={dnsLoading}
            />
          </div>
        </div>
      )}
    </div>
  );
}
