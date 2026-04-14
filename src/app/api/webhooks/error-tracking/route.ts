import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { tasks, alerts, projects } from "../../../../../drizzle/schema";
import { eq, and, asc } from "drizzle-orm";
import { z } from "zod";
import crypto from "crypto";

/**
 * Supported webhook formats:
 * - Sentry/GlitchTip: { event, project_slug, message, level, url, ... }
 * - Bugsink: { event, project, title, level, ... }
 * - Generic: { title, message, level, url, stacktrace, project_id }
 */

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

/**
 * POST /api/webhooks/error-tracking
 *
 * Receives error tracking payloads and:
 * 1. Creates a Kanban card with the error context
 * 2. Creates an alert if the error is critical
 */
export async function POST(request: Request) {
  // Verify webhook signature if secret is configured
  if (WEBHOOK_SECRET) {
    const signature = request.headers.get("x-webhook-signature")
      || request.headers.get("sentry-hook-signature")
      || request.headers.get("x-bugsink-signature");

    const body = await request.text();

    if (!verifySignature(body, signature, WEBHOOK_SECRET)) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    // Re-parse body since we consumed it
    const payload = JSON.parse(body);
    return handlePayload(payload, request);
  }

  const payload = await request.json();
  return handlePayload(payload, request);
}

async function handlePayload(
  payload: Record<string, unknown>,
  request: Request
) {
  // Normalize the payload from different formats
  const normalized = normalizePayload(payload);

  if (!normalized.title) {
    return NextResponse.json(
      { error: "Could not parse error title from payload" },
      { status: 400 }
    );
  }

  // Find the project to attach the card to
  let projectId: string | null = normalized.projectId;

  if (!projectId && normalized.projectSlug) {
    // Try to match by project name
    const project = await db.query.projects.findFirst({
      where: eq(projects.name, normalized.projectSlug),
    });
    projectId = project?.id ?? null;
  }

  if (!projectId) {
    // Use the first project as fallback
    const firstProject = await db.query.projects.findFirst({
      orderBy: [asc(projects.createdAt)],
    });
    projectId = firstProject?.id ?? null;
  }

  if (!projectId) {
    return NextResponse.json(
      { error: "No project found to attach the error card" },
      { status: 422 }
    );
  }

  // Get max position in the backlog column
  const existingTasks = await db.query.tasks.findMany({
    where: and(
      eq(tasks.projectId, projectId),
      eq(tasks.status, "backlog")
    ),
    orderBy: [asc(tasks.position)],
  });
  const maxPosition =
    existingTasks.length > 0
      ? Math.max(...existingTasks.map((t) => t.position))
      : -1;

  // Determine priority from error level
  const priority = levelToPriority(normalized.level);

  // Create the Kanban card
  const [task] = await db
    .insert(tasks)
    .values({
      projectId,
      title: `[Bug] ${normalized.title}`.slice(0, 500),
      description: normalized.message || null,
      status: priority === "critical" ? "in_progress" : "backlog",
      priority,
      position: maxPosition + 1,
      errorLink: normalized.url || null,
      errorPayload: {
        source: normalized.source,
        level: normalized.level,
        stacktrace: normalized.stacktrace,
        environment: normalized.environment,
        timestamp: normalized.timestamp || new Date().toISOString(),
        raw_event_id: normalized.eventId,
      },
      tags: ["bug", "auto-created"],
    })
    .returning();

  // Create alert for critical/fatal errors
  if (priority === "critical" || normalized.level === "fatal") {
    await db.insert(alerts).values({
      severity: "critical",
      title: `Critical error: ${normalized.title}`.slice(0, 500),
      message: `Auto-created from ${normalized.source} webhook. Task ID: ${task.id}`,
      source: "webhook",
    });
  }

  return NextResponse.json(
    {
      success: true,
      taskId: task.id,
      status: task.status,
      priority: task.priority,
    },
    { status: 201 }
  );
}

// ============================================================
// Payload normalization for different error tracking platforms
// ============================================================

interface NormalizedError {
  title: string;
  message: string | null;
  level: string;
  url: string | null;
  stacktrace: string | null;
  projectId: string | null;
  projectSlug: string | null;
  environment: string | null;
  timestamp: string | null;
  eventId: string | null;
  source: string;
}

function normalizePayload(
  payload: Record<string, unknown>
): NormalizedError {
  // Sentry / GlitchTip format
  if (payload.event && typeof payload.event === "object") {
    const event = payload.event as Record<string, unknown>;
    const exception = event.exception as
      | { values?: { type?: string; value?: string; stacktrace?: unknown }[] }
      | undefined;

    const firstException = exception?.values?.[0];

    return {
      title:
        firstException
          ? `${firstException.type}: ${firstException.value}`
          : (event.title as string) ||
            (event.message as string) ||
            (payload.message as string) ||
            "Unknown Error",
      message: (event.message as string) || (payload.message as string) || null,
      level: (event.level as string) || (payload.level as string) || "error",
      url: (payload.url as string) || null,
      stacktrace: firstException?.stacktrace
        ? JSON.stringify(firstException.stacktrace)
        : null,
      projectId: null,
      projectSlug:
        (payload.project_slug as string) ||
        (payload.project as string) ||
        null,
      environment: (event.environment as string) || null,
      timestamp: (event.timestamp as string) || null,
      eventId: (event.event_id as string) || null,
      source: "sentry",
    };
  }

  // Bugsink format
  if (payload.title && payload.project) {
    return {
      title: payload.title as string,
      message: (payload.message as string) || null,
      level: (payload.level as string) || "error",
      url: (payload.url as string) || null,
      stacktrace: (payload.stacktrace as string) || null,
      projectId: null,
      projectSlug: payload.project as string,
      environment: (payload.environment as string) || null,
      timestamp: (payload.timestamp as string) || null,
      eventId: (payload.event_id as string) || null,
      source: "bugsink",
    };
  }

  // Generic format
  return {
    title:
      (payload.title as string) ||
      (payload.message as string) ||
      "Unknown Error",
    message: (payload.message as string) || null,
    level: (payload.level as string) || "error",
    url: (payload.url as string) || null,
    stacktrace: (payload.stacktrace as string) || null,
    projectId: (payload.project_id as string) || null,
    projectSlug: (payload.project_slug as string) || null,
    environment: (payload.environment as string) || null,
    timestamp: (payload.timestamp as string) || null,
    eventId: (payload.event_id as string) || null,
    source: "generic",
  };
}

function levelToPriority(
  level: string
): "critical" | "high" | "medium" | "low" {
  switch (level.toLowerCase()) {
    case "fatal":
    case "critical":
      return "critical";
    case "error":
      return "high";
    case "warning":
      return "medium";
    default:
      return "low";
  }
}

function verifySignature(
  body: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
