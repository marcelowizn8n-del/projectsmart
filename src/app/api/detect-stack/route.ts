import { NextResponse } from "next/server";
import { detectStack } from "@/lib/stack-detector";
import { z } from "zod";

const detectSchema = z.object({
  domain: z.string().min(1).max(255),
});

/**
 * POST /api/detect-stack - Detect the technology stack of a domain
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = detectSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await detectStack(parsed.data.domain);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Detection failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
