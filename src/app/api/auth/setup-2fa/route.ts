import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "../../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { authenticator } from "otplib";
import { logAudit } from "@/lib/audit";

/**
 * POST /api/auth/setup-2fa - Generate a TOTP secret and return the provisioning URI
 *
 * Requires authenticated session. Returns the secret and a otpauth:// URI
 * that the client renders as a QR code.
 */
export async function POST() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (user.totpVerified) {
    return NextResponse.json(
      { error: "2FA already configured" },
      { status: 400 }
    );
  }

  // Generate new secret
  const secret = authenticator.generateSecret();

  // Save the secret (not yet verified)
  await db
    .update(users)
    .set({ totpSecret: secret, totpVerified: false, updatedAt: new Date() })
    .where(eq(users.id, session.user.id));

  // Generate the provisioning URI for QR code
  const otpauthUri = authenticator.keyuri(
    user.email,
    "VPS Panel",
    secret
  );

  await logAudit({
    action: "2fa_setup",
    resource: "auth",
    resourceId: session.user.id,
    userId: session.user.id,
  });

  return NextResponse.json({
    secret,
    otpauthUri,
    message: "Scan the QR code with your authenticator app, then verify with a code",
  });
}
