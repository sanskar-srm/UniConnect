import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { ApiError, type ApiErrorCode } from "../lib/errors";
import { logger } from "../lib/logger";

interface PrismaLikeError {
  name?: string;
  code?: string;
  meta?: Record<string, unknown>;
}

/** Duck-typed so it survives Prisma's generated-client packaging changes. */
function asPrismaError(error: unknown): PrismaLikeError | null {
  if (typeof error !== "object" || error === null) return null;
  const candidate = error as PrismaLikeError;
  const isPrisma =
    typeof candidate.name === "string" &&
    candidate.name.startsWith("Prisma") &&
    typeof candidate.code === "string";
  return isPrisma ? candidate : null;
}

function translatePrismaError(error: PrismaLikeError): ApiError | null {
  switch (error.code) {
    case "P2002":
      return ApiError.conflict("A record with those unique values already exists", error.meta);
    case "P2003":
      return ApiError.badRequest("Referenced record does not exist", error.meta);
    case "P2025":
      return ApiError.notFound("Record not found");
    default:
      return null;
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`No route matches ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let apiError: ApiError;

  if (error instanceof ApiError) {
    apiError = error;
  } else {
    const prismaError = asPrismaError(error);
    const translated = prismaError ? translatePrismaError(prismaError) : null;

    if (translated) {
      apiError = translated;
    } else if (error instanceof SyntaxError && "body" in error) {
      apiError = ApiError.badRequest("Request body is not valid JSON");
    } else {
      apiError = ApiError.internal();
    }
  }

  const logMeta = {
    method: req.method,
    path: req.originalUrl,
    status: apiError.statusCode,
    requestId: req.requestId,
  };

  if (apiError.statusCode >= 500) {
    logger.error((error as Error)?.message ?? "Unhandled error", {
      ...logMeta,
      stack: (error as Error)?.stack,
    });
  } else {
    logger.warn(apiError.message, logMeta);
  }

  const code: ApiErrorCode = apiError.code;

  res.status(apiError.statusCode).json({
    error: {
      code,
      message: apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
      ...(env.isProduction || apiError.statusCode < 500
        ? {}
        : { stack: (error as Error)?.stack?.split("\n").slice(0, 5) }),
      requestId: req.requestId,
    },
  });
}
