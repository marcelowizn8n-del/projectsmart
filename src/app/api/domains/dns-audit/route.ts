import { NextResponse } from "next/server";
import { auditDNS } from "@/lib/dns-auditor";
import { db } from "@/lib/db";
import { domainChecks } from "../../../../../drizzle/schema";
import { z } from "zod";

const dnsAuditSchema = z.object({
  domain: z.string().min(1).max(255),
  applicationId: z.string().uuid().optional(),
});

/**
 * POST /api/domains/dns-audit - Audit DNS records for a domain
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = dnsAuditSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { domain, applicationId } = parsed.data;

  const result = await auditDNS(domain);

  // Persist if linked to an application
  if (applicationId) {
    await db.insert(domainChecks).values({
      applicationId,
      domain,
      hasMx: result.mx.found,
      hasSpf: result.spf.found,
      spfLookupCount: result.spf.lookupCount,
      hasDkim: result.dkim.found,
      hasDmarc: result.dmarc.found,
      dnsDetails: result as unknown as Record<string, unknown>,
    });
  }

  return NextResponse.json(result);
}
