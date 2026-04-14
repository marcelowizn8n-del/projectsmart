import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { alerts } from "../../../../drizzle/schema";
import { eq, desc, and } from "drizzle-orm";
import { z } from "zod";

/**
 * GET /api/alerts?acknowledged=false&severity=critical&limit=50
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const acknowledged = params.get("acknowledged");
  const severity = params.get("severity");
  const limit = Math.min(parseInt(params.get("limit") || "50", 10), 200);

  const conditions = [];

  if (acknowledged === "false") {
    conditions.push(eq(alerts.acknowledged, false));
  } else if (acknowledged === "true") {
    conditions.push(eq(alerts.acknowledged, true));
  }

  if (severity && ["critical", "warning", "info"].includes(severity)) {
    conditions.push(
      eq(alerts.severity, severity as "critical" | "warning" | "info")
    );
  }

  const results = await db.query.alerts.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [desc(alerts.createdAt)],
    limit,
  });

  return NextResponse.json(results);
}

const acknowledgeSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().optional(),
});

/**
 * PATCH /api/alerts - Acknowledge an alert
 */
export async function PATCH(request: Request) {
  const body = await request.json();
  const parsed = acknowledgeSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(alerts)
    .set({
      acknowledged: true,
      acknowledgedBy: parsed.data.userId || null,
      acknowledgedAt: new Date(),
    })
    .where(eq(alerts.id, parsed.data.id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
