import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../lib/errors";

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

interface Issue {
  field: string;
  message: string;
}

function formatIssues(error: { issues: { path: PropertyKey[]; message: string }[] }): Issue[] {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "(root)",
    message: issue.message,
  }));
}

/** How many fields a message names before it just says how many more there are. */
const MAX_NAMED_FIELDS = 4;

/**
 * A rejected body is almost always someone's form, so the message names the fields rather
 * than saying "Invalid request body" and leaving them to guess (18 Oct 2026 - members got
 * stuck on registration for exactly this reason). `details` still carries the per-field
 * messages, which is what the app maps onto its own labels; this is the fallback text for
 * anything that only shows `message`. A bad query or path is never a form, so it is left alone.
 */
function describeIssues(key: "body" | "query" | "params", issues: Issue[]): string {
  if (key !== "body" || issues.length === 0) return `Invalid request ${key}`;

  const named = issues.slice(0, MAX_NAMED_FIELDS).map((issue) => `${issue.field}: ${issue.message}`);
  const rest = issues.length - named.length;
  return rest > 0 ? `${named.join("; ")}; and ${rest} more` : named.join("; ");
}

/**
 * Parsed output lands on req.validated rather than overwriting req.body/req.query:
 * Express 5 exposes req.query as a getter, so reassigning it throws.
 */
export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.validated = {};

    for (const key of ["body", "query", "params"] as const) {
      const schema = schemas[key];
      if (!schema) continue;

      const result = schema.safeParse(req[key]);
      if (!result.success) {
        const issues = formatIssues(result.error);
        next(ApiError.badRequest(describeIssues(key, issues), issues));
        return;
      }
      req.validated[key] = result.data;
    }

    next();
  };
}

export function validatedBody<T>(req: Request): T {
  return req.validated?.body as T;
}

export function validatedQuery<T>(req: Request): T {
  return req.validated?.query as T;
}

export function validatedParams<T>(req: Request): T {
  return req.validated?.params as T;
}
