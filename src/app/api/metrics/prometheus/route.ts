import { NextResponse, type NextRequest } from "next/server";
import { queryRange, queryInstant, promQueries } from "@/lib/prometheus";
import { z } from "zod";

const rangeQuerySchema = z.object({
  query: z.string().min(1),
  start: z.string().datetime(),
  end: z.string().datetime(),
  step: z.string().default("60s"),
});

/**
 * GET /api/metrics/prometheus?type=cpu&instance=x&hours=1
 * Quick access to pre-built node_exporter queries
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const type = params.get("type");
  const instance = params.get("instance") || undefined;
  const hours = parseInt(params.get("hours") || "1", 10);

  if (!type) {
    return NextResponse.json(
      { error: "type parameter required (cpu, ram, disk, network_in, network_out, load, uptime)" },
      { status: 400 }
    );
  }

  const queryMap: Record<string, (instance?: string) => string> = {
    cpu: promQueries.cpuUsage,
    ram: promQueries.ramUsage,
    disk: promQueries.diskUsage,
    network_in: promQueries.networkIn,
    network_out: promQueries.networkOut,
    load: promQueries.loadAvg,
    uptime: promQueries.uptime,
  };

  const queryFn = queryMap[type];
  if (!queryFn) {
    return NextResponse.json(
      { error: `Unknown type: ${type}. Valid: ${Object.keys(queryMap).join(", ")}` },
      { status: 400 }
    );
  }

  const query = queryFn(instance);
  const end = new Date();
  const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
  const step = hours <= 1 ? "15s" : hours <= 6 ? "60s" : "300s";

  try {
    const result = await queryRange(query, start, end, step);
    return NextResponse.json({
      query,
      type,
      instance,
      hours,
      step,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Query failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

/**
 * POST /api/metrics/prometheus - Execute a custom PromQL range query
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = rangeQuerySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await queryRange(
      parsed.data.query,
      new Date(parsed.data.start),
      new Date(parsed.data.end),
      parsed.data.step
    );
    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Query failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
