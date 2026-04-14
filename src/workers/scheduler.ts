/**
 * Simple interval-based task scheduler for background workers.
 *
 * In production, this would be replaced by a proper job queue (BullMQ, etc.)
 * or deployed as a separate process. For the MVP, we use setInterval
 * and can trigger workers via API routes.
 */

interface ScheduledJob {
  name: string;
  intervalMs: number;
  handler: () => Promise<void>;
  timer?: ReturnType<typeof setInterval>;
  lastRun?: Date;
  running: boolean;
}

class WorkerScheduler {
  private jobs = new Map<string, ScheduledJob>();

  register(
    name: string,
    intervalMs: number,
    handler: () => Promise<void>
  ): void {
    this.jobs.set(name, { name, intervalMs, handler, running: false });
  }

  start(name: string): void {
    const job = this.jobs.get(name);
    if (!job || job.timer) return;

    // Run immediately, then on interval
    this.runJob(job);

    job.timer = setInterval(() => this.runJob(job), job.intervalMs);
    console.log(
      `[Scheduler] Started "${name}" (interval: ${job.intervalMs / 1000}s)`
    );
  }

  stop(name: string): void {
    const job = this.jobs.get(name);
    if (!job || !job.timer) return;

    clearInterval(job.timer);
    job.timer = undefined;
    console.log(`[Scheduler] Stopped "${name}"`);
  }

  startAll(): void {
    for (const name of this.jobs.keys()) {
      this.start(name);
    }
  }

  stopAll(): void {
    for (const name of this.jobs.keys()) {
      this.stop(name);
    }
  }

  getStatus(): {
    name: string;
    running: boolean;
    active: boolean;
    lastRun?: Date;
  }[] {
    return Array.from(this.jobs.values()).map((job) => ({
      name: job.name,
      running: job.running,
      active: !!job.timer,
      lastRun: job.lastRun,
    }));
  }

  private async runJob(job: ScheduledJob): Promise<void> {
    if (job.running) {
      console.log(`[Scheduler] Skipping "${job.name}" (still running)`);
      return;
    }

    job.running = true;
    try {
      await job.handler();
      job.lastRun = new Date();
    } catch (error) {
      console.error(`[Scheduler] Job "${job.name}" failed:`, error);
    } finally {
      job.running = false;
    }
  }
}

export const scheduler = new WorkerScheduler();
