import { Router } from "express";
import { z } from "zod";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validatedQuery } from "../middleware/validate";
import { commentsQuerySchema } from "../schemas/post.schema";
import {
  listNotifications,
  markAllNotificationsRead,
  unreadNotificationCount,
} from "../services/notification.service";

/**
 * `scope=all` is sent by clients that know the notification kinds added with connections
 * (rows without a post, removal notices). Without it the response is exactly what older
 * installed builds expect.
 */
const scopeSchema = z.object({ scope: z.enum(["legacy", "all", "everything"]).default("legacy") });
const listQuerySchema = commentsQuerySchema.extend(scopeSchema.shape);

type ListQuery = z.infer<typeof listQuerySchema>;
type ScopeQuery = z.infer<typeof scopeSchema>;

/** The caller's own Activity notifications. No route names another user. */
export const notificationRouter: Router = Router();

notificationRouter.use(requireAuth);

notificationRouter.get("/", validate({ query: listQuerySchema }), async (req, res) => {
  const query = validatedQuery<ListQuery>(req);
  const page = await listNotifications({
    recipientId: currentUser(req).id,
    scope: query.scope,
    limit: query.limit,
    cursor: query.cursor,
  });
  res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
});

notificationRouter.get("/unread-count", validate({ query: scopeSchema }), async (req, res) => {
  const { scope } = validatedQuery<ScopeQuery>(req);
  res.status(200).json({ data: { count: await unreadNotificationCount(currentUser(req).id, scope) } });
});

notificationRouter.post("/read", async (req, res) => {
  res.status(200).json({ data: { updated: await markAllNotificationsRead(currentUser(req).id) } });
});
