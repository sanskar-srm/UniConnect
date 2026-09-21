import { createApp } from "./app";
import { env } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./db/prisma";
import { logger } from "./lib/logger";
import { getEmailProvider } from "./services/email";

async function main() {
  await connectDatabase();

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info("UniConnect API listening", {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      env: env.NODE_ENV,
      emailProvider: getEmailProvider().name,
      googleAuth: env.GOOGLE_AUTH_ENABLED ? "enabled" : "disabled",
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  logger.error("Fatal startup error", { error: (error as Error).message, stack: (error as Error).stack });
  process.exit(1);
});
