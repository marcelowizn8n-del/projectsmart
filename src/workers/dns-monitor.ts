import { db } from "@/lib/db";
import { applications, domainChecks } from "../../drizzle/schema";
import { auditDNS } from "@/lib/dns-auditor";
import { isNotNull } from "drizzle-orm";

/**
 * DNS Monitor Worker
 *
 * Runs every 12 hours. Audits DNS records (MX, SPF, DKIM, DMARC)
 * for all applications that have a domain configured.
 */
export async function runDNSMonitor(): Promise<void> {
  console.log("[DNS Monitor] Starting DNS audit scan...");

  const apps = await db.query.applications.findMany({
    where: isNotNull(applications.domain),
  });

  let checked = 0;

  for (const app of apps) {
    if (!app.domain) continue;

    try {
      const result = await auditDNS(app.domain);

      await db.insert(domainChecks).values({
        applicationId: app.id,
        domain: app.domain,
        hasMx: result.mx.found,
        hasSpf: result.spf.found,
        spfLookupCount: result.spf.lookupCount,
        hasDkim: result.dkim.found,
        hasDmarc: result.dmarc.found,
        dnsDetails: result as unknown as Record<string, unknown>,
      });

      checked++;

      await new Promise((r) => setTimeout(r, 1000));
    } catch (error) {
      console.error(
        `[DNS Monitor] Failed to audit ${app.domain}:`,
        error
      );
    }
  }

  console.log(`[DNS Monitor] Done. Audited: ${checked} domains`);
}
