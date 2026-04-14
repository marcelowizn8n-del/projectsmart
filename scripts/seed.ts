/**
 * Seed script: creates the initial admin user and demo project.
 *
 * Usage:
 *   npx tsx scripts/seed.ts
 *
 * Environment:
 *   DATABASE_URL must be set (use .env or pass inline)
 */

import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import pg from "pg";
import { hash } from "bcryptjs";
import { users, projects } from "../drizzle/schema";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@vpspanel.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123456";
const ADMIN_NAME = process.env.ADMIN_NAME || "Administrador";

async function main() {
  console.log("Connecting to database...");

  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool);

  // Check if admin already exists
  const [existingAdmin] = await db
    .select()
    .from(users)
    .where(eq(users.email, ADMIN_EMAIL))
    .limit(1);

  if (existingAdmin) {
    console.log(`Admin user "${ADMIN_EMAIL}" already exists. Skipping.`);
    await pool.end();
    return;
  }

  // Hash password (cost factor 12)
  const passwordHash = await hash(ADMIN_PASSWORD, 12);

  // Create admin user
  const [user] = await db
    .insert(users)
    .values({
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      passwordHash,
      role: "admin",
      totpVerified: false,
    })
    .returning();

  console.log(`\nAdmin user created:`);
  console.log(`  ID:    ${user.id}`);
  console.log(`  Email: ${user.email}`);
  console.log(`  Name:  ${user.name}`);
  console.log(`  Role:  ${user.role}`);
  console.log(`  Pass:  ${ADMIN_PASSWORD}`);
  console.log(`  2FA:   Not configured (set up after first login)`);

  // Create a demo project
  const [project] = await db
    .insert(projects)
    .values({
      name: "Projeto Demo",
      description: "Projeto de demonstracao criado pelo seed",
      color: "#3b82f6",
    })
    .returning();

  console.log(`\nDemo project created: "${project.name}" (${project.id})`);

  await pool.end();
  console.log("\nSeed complete.");
  console.log("\nChange the default password immediately after first login!");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
