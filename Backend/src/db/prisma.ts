import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../config/env";
import { logger } from "../lib/logger";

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
const adapter = new PrismaPg(
  {
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  },
  {
    // The pooler dropping an idle connection is routine; log it rather than lose it silently.
    onPoolError: (error) => logger.warn("Database pool connection error", { error: error.message }),
  },
);

export const prisma = new PrismaClient({
  adapter,
  log: env.isDevelopment ? ["warn", "error"] : ["error"],
});

/**
 * With a driver adapter $connect() does not open a connection, so a wrong URL or a paused
 * Supabase project would only surface on the first request. A real round trip proves it now.
 */
export async function connectDatabase(): Promise<{ latencyMs: number; host: string }> {
  const host = safeHost(env.DATABASE_URL);
  const started = Date.now();
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    throw new Error(
      `Could not reach the database at ${host}: ${(error as Error).message}. ` +
        "Check DATABASE_URL, and that the Supabase project is not paused.",
    );
  }
  return { latencyMs: Date.now() - started, host };
}

function safeHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "5432"}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
