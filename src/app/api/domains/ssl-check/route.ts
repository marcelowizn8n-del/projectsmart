import { NextResponse, type NextRequest } from "next/server";
import { checkSSL, getSSLAlertSeverity } from "@/lib/ssl-checker";
import { db } from "@/lib/db";
import { domainChecks, alerts } from "../../../../../drizzle/schema";
import { z } from "zod";

const sslCheckSchema = z.object({
  domain: z.string().min(1).max(255),
  applicationId: z.string().uuid().optional(),
});

/**
 * POST /api/domains/ssl-check - Check SSL certificate for a domain
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = sslCheckSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { domain, applicationId } = parsed.data;

  const result = await checkSSL(domain);

  // Persist the check result if linked to an application
  if (applicationId) {
    await db.insert(domainChecks).values({
      applicationId,
      domain,
      sslValid: result.valid,
      sslIssuer: result.issuer || null,
      sslExpiresAt: result.expiresAt.getTime() > 0 ? result.expiresAt : null,
      sslDaysRemaining: result.daysRemaining,
    });

    // Create alert if needed
    const severity = getSSLAlertSeverity(result.daysRemaining);
    if (severity) {
      await db.insert(alerts).values({
        applicationId,
        severity,
        title: `SSL certificate for ${domain} expires in ${result.daysRemaining} days`,
        message: `Issuer: ${result.issuer}. Expires: ${result.expiresAt.toISOString()}`,
        source: "ssl_monitor",
      });
    }
  }

  return NextResponse.json(result);
}
