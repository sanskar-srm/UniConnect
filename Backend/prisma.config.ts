import "dotenv/config";
import { defineConfig, env } from "prisma/config";

/**
 * The CLI (migrate/introspect) uses DIRECT_URL - Supabase's session pooler on port 5432.
 * The running server uses DATABASE_URL, which points at the transaction pooler (6543):
 * great for lots of short-lived app queries, but it cannot hold the advisory locks that
 * migrations require.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? env("DATABASE_URL"),
  },
});
