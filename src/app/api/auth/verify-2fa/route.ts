import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { authenticator } from "otplib";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const verifySchema = z.object({
  code: z.string().length(6).regex(/^\d{6}$/),
});

/**
 * POST /api/auth/verify-2fa - Verify a TOTP code to confirm 2FA setup
 *
 * This finalizes the 2FA setup by verifying the user can generate valid codes.
 */
export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = verifySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid code format. Must be 6 digits." },
      { status: 400 }
    );
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
  });

  if (!user || !user.totpSecret) {
    return NextResponse.json(
      { error: "2FA setup not initiated. Call /api/auth/setup-2fa first." },
      { status: 400 }
    );
  }

  const isValid = authenticator.verify({
    token: parsed.data.code,
    secret: user.totpSecret,
  });

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid code. Please try again." },
      { status: 400 }
    );
  }

  // Mark 2FA as verified
  await db
    .update(users)
    .set({ totpVerified: true, updatedAt: new Date() })
    .where(eq(users.id, session.user.id));

  await logAudit({
    action: "2fa_verify",
    resource: "auth",
    resourceId: session.user.id,
    userId: session.user.id,
  });

  return NextResponse.json({
    success: true,
    message: "2FA successfully configured",
  });
}
