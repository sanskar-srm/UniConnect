import { Router } from "express";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validatedQuery } from "../middleware/validate";
import { commentsQuerySchema, type CommentsQuery } from "../schemas/post.schema";
import {
  listNotifications,
  markAllNotificationsRead,
  unreadNotificationCount,
} from "../services/notification.service";

/** The caller's own Activity notifications. No route names another user. */
export const notificationRouter: Router = Router();

notificationRouter.use(requireAuth);

notificationRouter.get("/", validate({ query: commentsQuerySchema }), async (req, res) => {
  const query = validatedQuery<CommentsQuery>(req);
  const page = await listNotifications({
    recipientId: currentUser(req).id,
    limit: query.limit,
    cursor: query.cursor,
  });
  res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
});

notificationRouter.get("/unread-count", async (req, res) => {
  res.status(200).json({ data: { count: await unreadNotificationCount(currentUser(req).id) } });
});

notificationRouter.post("/read", async (req, res) => {
  res.status(200).json({ data: { updated: await markAllNotificationsRead(currentUser(req).id) } });
});
