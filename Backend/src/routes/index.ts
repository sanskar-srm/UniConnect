import { Router } from "express";
import { pushTokenLimiter } from "../middleware/rateLimit";
import { adminRouter } from "./admin.routes";
import { authRouter } from "./auth.routes";
import { conversationRouter, messageRequestRouter, userRouter } from "./chat.routes";
import { connectionRouter } from "./connection.routes";
import { libraryRouter } from "./library.routes";
import { notificationRouter } from "./notification.routes";
import { commentRouter, joinRequestRouter, postRouter } from "./post.routes";
import { privacyRouter } from "./privacy.routes";
import { profileRouter } from "./profile.routes";
import { metaRouter, universityRouter } from "./university.routes";

export const apiRouter: Router = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/posts", postRouter);
apiRouter.use("/comments", commentRouter);
apiRouter.use("/join-requests", joinRequestRouter);
apiRouter.use("/universities", universityRouter);
apiRouter.use("/meta", metaRouter);
// Before /users so "/users/me/..." never reaches the "/users/:id" route.
// Ahead of every requireAuth on /users/me: a client stuck in a registration loop is turned away
// by user id (from the token's signature) without a database read.
apiRouter.use("/users/me/push-tokens", pushTokenLimiter);
apiRouter.use("/users/me", profileRouter);
apiRouter.use("/users/me", privacyRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/conversations", conversationRouter);
apiRouter.use("/message-requests", messageRequestRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/connections", connectionRouter);
apiRouter.use("/library", libraryRouter);
apiRouter.use("/admin", adminRouter);
