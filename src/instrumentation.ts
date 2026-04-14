/**
 * Next.js Instrumentation hook.
 * Runs once when the server starts (both dev and production).
 * https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  // Only run on the server (Node.js runtime)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initWorkers } = await import("@/lib/init-workers");
    initWorkers();
  }
}
