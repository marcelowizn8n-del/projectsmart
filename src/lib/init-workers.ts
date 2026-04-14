import { scheduler } from "@/workers/scheduler";
import { runSSLMonitor } from "@/workers/ssl-monitor";
import { runDNSMonitor } from "@/workers/dns-monitor";
import { runHealthCollector } from "@/workers/health-collector";

let initialized = false;

/**
 * Register and start all background workers.
 * Call this once during app initialization (e.g., in instrumentation.ts).
 *
 * Workers:
 * - health-collector: every 60s  (system metrics via SSH)
 * - ssl-monitor:      every 6h   (certificate expiry checks)
 * - dns-monitor:      every 12h  (MX/SPF/DKIM/DMARC audit)
 */
export function initWorkers() {
  if (initialized) return;
  initialized = true;

  scheduler.register("health-collector", 60_000, runHealthCollector);
  scheduler.register("ssl-monitor", 6 * 60 * 60 * 1000, runSSLMonitor);
  scheduler.register("dns-monitor", 12 * 60 * 60 * 1000, runDNSMonitor);

  // Only start workers if explicitly enabled (avoid running in build/dev)
  if (process.env.ENABLE_WORKERS === "true") {
    scheduler.startAll();
    console.log("[Workers] All background workers started");
  } else {
    console.log(
      "[Workers] Background workers registered but not started (set ENABLE_WORKERS=true to enable)"
    );
  }
}
