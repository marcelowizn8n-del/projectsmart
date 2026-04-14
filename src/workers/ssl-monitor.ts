import { db } from "@/lib/db";
import { applications, domainChecks, alerts } from "../../drizzle/schema";
import { checkSSL, getSSLAlertSeverity } from "@/lib/ssl-checker";
import { isNotNull } from "drizzle-orm";

/**
 * SSL Monitor Worker
 *
 * Runs every 6 hours. Checks SSL certificates for all applications
 * that have a domain configured. Creates alerts at 30, 14, and 7 day thresholds.
 */
export async function runSSLMonitor(): Promise<void> {
  console.log("[SSL Monitor] Starting SSL certificate scan...");

  const apps = await db.query.applications.findMany({
    where: isNotNull(applications.domain),
  });

  let checked = 0;
  let alertsCreated = 0;

  for (const app of apps) {
    if (!app.domain) continue;

    try {
      const result = await checkSSL(app.domain);

      // Persist check
      await db.insert(domainChecks).values({
        applicationId: app.id,
        domain: app.domain,
        sslValid: result.valid,
        sslIssuer: result.issuer || null,
        sslExpiresAt: result.expiresAt.getTime() > 0 ? result.expiresAt : null,
        sslDaysRemaining: result.daysRemaining,
      });

      checked++;

      // Create alert if needed
      const severity = getSSLAlertSeverity(result.daysRemaining);
      if (severity) {
        await db.insert(alerts).values({
          applicationId: app.id,
          severity,
          title: `SSL certificate for ${app.domain} expires in ${result.daysRemaining} days`,
          message: `Application: ${app.name}. Issuer: ${result.issuer}. Expires: ${result.expiresAt.toISOString()}`,
          source: "ssl_monitor",
        });
        alertsCreated++;
      }

      // Don't flood: small delay between checks
      await new Promise((r) => setTimeout(r, 500));
    } catch (error) {
      console.error(
        `[SSL Monitor] Failed to check ${app.domain}:`,
        error
      );
    }
  }

  console.log(
    `[SSL Monitor] Done. Checked: ${checked}, Alerts: ${alertsCreated}`
  );
}
