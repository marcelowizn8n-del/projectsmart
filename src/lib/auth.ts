import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { authenticator } from "otplib";
import { db } from "./db";
import { users } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import { logAudit } from "./audit";

declare module "next-auth" {
  interface User {
    role: string;
    totpVerified: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: string;
      totpVerified: boolean;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: string;
    totpVerified: boolean;
    /** true once user has passed 2FA in this session */
    twoFactorComplete: boolean;
  }
}

const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totpCode: { label: "2FA Code", type: "text" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        const totpCode = credentials?.totpCode as string | undefined;

        if (!email || !password) return null;

        const user = await db.query.users.findFirst({
          where: eq(users.email, email),
        });

        if (!user) {
          await logAudit({
            action: "login_failed",
            resource: "auth",
            details: { email, reason: "user_not_found" },
          });
          return null;
        }

        const passwordValid = await compare(password, user.passwordHash);
        if (!passwordValid) {
          await logAudit({
            action: "login_failed",
            resource: "auth",
            resourceId: user.id,
            details: { reason: "invalid_password" },
          });
          return null;
        }

        // If user has 2FA enabled, verify TOTP code
        if (user.totpVerified && user.totpSecret) {
          if (!totpCode) {
            // Signal to the client that 2FA is needed
            throw new Error("2FA_REQUIRED");
          }

          const isValid = authenticator.verify({
            token: totpCode,
            secret: user.totpSecret,
          });

          if (!isValid) {
            await logAudit({
              action: "login_failed",
              resource: "auth",
              resourceId: user.id,
              details: { reason: "invalid_totp" },
            });
            throw new Error("INVALID_2FA");
          }
        }

        await logAudit({
          action: "login",
          resource: "auth",
          resourceId: user.id,
          details: { email: user.email },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          totpVerified: user.totpVerified,
        };
      },
    }),
  ],

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours
  },

  pages: {
    signIn: "/login",
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.role = user.role;
        token.totpVerified = user.totpVerified;
        token.twoFactorComplete = true;
      }
      return token;
    },

    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.totpVerified = token.totpVerified;
      return session;
    },
  },
};

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);
