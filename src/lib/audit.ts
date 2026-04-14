import { db } from "./db";
import { auditLogs } from "../../drizzle/schema";
import type { auditActionEnum } from "../../drizzle/schema";

type AuditAction = (typeof auditActionEnum.enumValues)[number];

interface AuditEntry {
  userId?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId ?? null,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
    });
  } catch (error) {
    // Audit logging should never crash the main flow
    console.error("[AUDIT] Failed to write audit log:", error);
  }
}

/**
 * Extract client info from a Request for audit logging.
 */
export function getClientInfo(request: Request) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "unknown",
    userAgent: request.headers.get("user-agent") ?? "unknown",
  };
}
