import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../config/env";

/**
 * Prisma 7 requires an explicit driver adapter; node-postgres talks to Supabase over the
 * standard connection string.
 *
 * The pool settings matter with a hosted pooler (Supabase pgbouncer): it drops pooled
 * connections without warning, and a stale socket surfaces as "Connection terminated
 * unexpectedly" on whatever query happens to pick it up. Recycling connections quickly and
 * keeping the TCP socket alive makes that far less likely, and a small ceiling stays well
 * inside the session pooler's per-user connection budget.
 */
const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
});

export const prisma = new PrismaClient({
  adapter,
  log: env.isDevelopment ? ["warn", "error"] : ["error"],
});

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
