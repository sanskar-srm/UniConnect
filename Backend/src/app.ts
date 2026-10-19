import cors, { type CorsOptions } from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { prisma } from "./db/prisma";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { globalLimiter } from "./middleware/rateLimit";
import { requestId } from "./middleware/requestId";
import { apiRouter } from "./routes";
import { shareRouter } from "./routes/share.routes";

function buildCorsOptions(): CorsOptions {
  if (env.corsOrigins === "*") {
    return { origin: true, credentials: false };
  }

  const allowed = new Set(env.corsOrigins);

  return {
    // React Native / Expo Go send no Origin header at all, so a missing origin is allowed;
    // browser callers (Expo web) must match the configured list.
    origin(origin, callback) {
      if (!origin || allowed.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: false,
  };
}

export function createApp(): Express {
  const app = express();

  if (env.TRUST_PROXY) app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(requestId);
  app.use(morgan(env.isDevelopment ? "dev" : "combined"));
  app.use(globalLimiter);

  app.get("/health", async (_req, res) => {
    let database = "up";
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = "down";
    }

    res.status(database === "up" ? 200 : 503).json({
      status: database === "up" ? "ok" : "degraded",
      service: "uniconnect-api",
      env: env.NODE_ENV,
      database,
      timestamp: new Date().toISOString(),
    });
  });

  // Public, unauthenticated, and deliberately outside the API prefix: these are URLs that
  // get pasted into chat apps, and two files that Android and iOS fetch from the site root.
  app.use(shareRouter);

  app.use(env.API_PREFIX, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
