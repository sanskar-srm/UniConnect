import { createApp } from "./app";
import { env } from "./config/env";
import { disconnectLibrary } from "./db/mongo";
import { connectDatabase, disconnectDatabase } from "./db/prisma";
import { pingCloudinary } from "./lib/cloudinary";
import { logger } from "./lib/logger";
import { attachRealtime } from "./realtime/server";
import { getEmailProvider } from "./services/email";
import { startExpirySweeper } from "./services/expiry.service";
import { startPushDispatch } from "./services/push.service";
import { startRetentionSweeper } from "./services/retention.service";

/**
 * Last line of defence. A stray rejected promise (a fire-and-forget call without .catch) is
 * logged and the server keeps serving - by default Node would exit on it. An uncaught exception
 * leaves the process in an unknown state, so it is logged with its stack and the process exits
 * non-zero for Railway to restart it, instead of disappearing without a trace.
 */
process.on("unhandledRejection", (reason) => {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  logger.error("Unhandled promise rejection", { error: error.message, stack: error.stack });
});
process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception - exiting", { error: error.message, stack: error.stack });
  process.exit(1);
});

async function checkCloudinary() {
  try {
    const { cloudName, latencyMs } = await pingCloudinary();
    logger.info("[2/4] Cloudinary connected and started successfully", { cloudName, latencyMs });
  } catch (error) {
    // Photo upload is optional, so the API still starts; only uploads will be refused.
    logger.warn("[2/4] Cloudinary NOT connected - photo uploads will fail", { error: (error as Error).message });
  }
}

/** Calls our own /health over HTTP, so this confirms the whole request path, not just listen(). */
async function checkHealth() {
  try {
    const response = await fetch(`http://127.0.0.1:${env.PORT}/health`, { signal: AbortSignal.timeout(10_000) });
    const body = (await response.json()) as Record<string, unknown>;
    const log = response.ok ? logger.info : logger.warn;
    log(`[4/4] Server health status: ${String(body.status).toUpperCase()}`, {
      http: response.status,
      database: body.database,
      url: `http://localhost:${env.PORT}/health`,
    });
  } catch (error) {
    logger.error("[4/4] Server health check failed", { error: (error as Error).message });
  }
}

async function main() {
  const db = await connectDatabase();
  logger.info("[1/4] Database (PostgreSQL) connected and started successfully", db);

  await checkCloudinary();

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info("[3/4] Server started successfully", {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      env: env.NODE_ENV,
      emailProvider: getEmailProvider().name,
      googleAuth: env.GOOGLE_AUTH_ENABLED ? "enabled" : "disabled",
      realtime: `ws://localhost:${env.PORT}${env.API_PREFIX}/realtime`,
    });
    void checkHealth();
  });

  // Node's default keep-alive (5s) is shorter than a reverse proxy's idle timeout, so the proxy
  // can reuse a socket the server is closing at that moment - the request fails as a reset / 502.
  // The server must outlast the proxy; headersTimeout must exceed keepAliveTimeout.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  server.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EADDRINUSE") {
      logger.error(`Port ${env.PORT} is already in use - stop the other server or change PORT in .env`);
    } else {
      logger.error("Server failed to start", { error: error.message });
    }
    process.exit(1);
  });

  const realtime = attachRealtime(server);
  // Posts that remove themselves (events, polls, full teams). State is in the database, so this
  // is safe to run on every instance and picks up where it left off after a restart.
  const stopSweeper = startExpirySweeper(env.EXPIRY_SWEEP_INTERVAL_MS);
  // Push notifications follow the same realtime events the sockets get (services/push.service.ts).
  const stopPush = startPushDispatch();
  // Old OTP codes and long-expired sessions (with their IP / user agent) are deleted on schedule.
  const stopRetention = startRetentionSweeper();

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down`);
    stopSweeper();
    stopPush();
    stopRetention();
    // Open sockets would otherwise keep server.close() from ever completing.
    await realtime.close();
    server.close(async () => {
      await disconnectDatabase();
      // Opened lazily by the first UniLearn library request; a no-op if there never was one.
      await disconnectLibrary();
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
