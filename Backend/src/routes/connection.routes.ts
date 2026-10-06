import { Router } from "express";
import { z } from "zod";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import { connectionLimiter } from "../middleware/rateLimit";
import { validate, validatedBody, validatedParams } from "../middleware/validate";
import {
  acceptConnectionRequest,
  connectionSummary,
  deleteConnection,
  listIncomingRequests,
  rejectConnectionRequest,
  sendConnectionRequest,
} from "../services/connection.service";

const connectBodySchema = z.object({
  /** Lower-cased so the pair key is canonical whatever case the client sent. */
  userId: z.uuid("Expected a user id").transform((value) => value.toLowerCase()),
});
const connectionIdParamSchema = z.object({ id: z.uuid("Expected a UUID") });

type ConnectBody = z.infer<typeof connectBodySchema>;
type ConnectionIdParam = z.infer<typeof connectionIdParamSchema>;

/**
 * Connections. Every route acts for the signed-in member only. There is deliberately no route
 * that lists anyone's connections - only counts (on profiles, capped at "100+") and mutual
 * connections (GET /users/:id/mutual-connections), which are the intersection with the caller's own.
 */
export const connectionRouter: Router = Router();

connectionRouter.use(requireAuth);

/** The caller's own count (capped) and how many requests wait for them. */
connectionRouter.get("/summary", async (req, res) => {
  res.status(200).json({ data: await connectionSummary(currentUser(req).id) });
});

/** Requests waiting for the caller's answer (Activity). */
connectionRouter.get("/requests", async (req, res) => {
  res.status(200).json({ data: await listIncomingRequests(currentUser(req).id) });
});

/** Connect: sends a request, or accepts theirs if they asked first. 409 during a cooldown. */
connectionRouter.post(
  "/",
  requireVerified,
  connectionLimiter,
  validate({ body: connectBodySchema }),
  async (req, res) => {
    const { userId } = validatedBody<ConnectBody>(req);
    const result = await sendConnectionRequest(currentUser(req), userId);
    res.status(result.outcome === "request_sent" ? 201 : 200).json({ data: result });
  },
);

connectionRouter.post(
  "/:id/accept",
  requireVerified,
  connectionLimiter,
  validate({ params: connectionIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConnectionIdParam>(req);
    res.status(200).json({ data: await acceptConnectionRequest(id, currentUser(req).id) });
  },
);

connectionRouter.post(
  "/:id/reject",
  requireVerified,
  connectionLimiter,
  validate({ params: connectionIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConnectionIdParam>(req);
    res.status(200).json({ data: await rejectConnectionRequest(id, currentUser(req).id) });
  },
);

/** Cancel your pending request, or remove a connection (either member). */
connectionRouter.delete(
  "/:id",
  connectionLimiter,
  validate({ params: connectionIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConnectionIdParam>(req);
    res.status(200).json({ data: await deleteConnection(id, currentUser(req).id) });
  },
);
