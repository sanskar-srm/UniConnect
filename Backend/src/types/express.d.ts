import type { Department, University, User } from "../generated/prisma/client";

declare global {
  namespace Express {
    interface Request {
      /** Populated by requireAuth / optionalAuth. */
      currentUser?: User & { university: University; department: Department | null };
      /** Populated by the validate() middleware - Express 5 makes req.query read-only. */
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
      requestId?: string;
    }
  }
}

export {};
