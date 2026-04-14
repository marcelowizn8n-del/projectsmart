import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auditLogs } from "../../../../drizzle/schema";
import { desc, eq, and, gte } from "drizzle-orm";

/**
 * GET /api/audit-logs?action=create&resource=task&limit=100&offset=0&since=2024-01-01
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  const resource = params.get("resource");
  const userId = params.get("userId");
  const since = params.get("since");
  const limit = Math.min(parseInt(params.get("limit") || "100", 10), 500);
  const offset = parseInt(params.get("offset") || "0", 10);

  const conditions = [];

  if (action) {
    conditions.push(
      eq(
        auditLogs.action,
        action as (typeof auditLogs.action.enumValues)[number]
      )
    );
  }

  if (resource) {
    conditions.push(eq(auditLogs.resource, resource));
  }

  if (userId) {
    conditions.push(eq(auditLogs.userId, userId));
  }

  if (since) {
    conditions.push(gte(auditLogs.createdAt, new Date(since)));
  }

  const results = await db.query.auditLogs.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [desc(auditLogs.createdAt)],
    limit,
    offset,
  });

  return NextResponse.json(results);
}
