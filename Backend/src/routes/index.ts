import { Router } from "express";
import { authRouter } from "./auth.routes";
import { commentRouter, postRouter } from "./post.routes";
import { metaRouter, universityRouter } from "./university.routes";

export const apiRouter: Router = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/posts", postRouter);
apiRouter.use("/comments", commentRouter);
apiRouter.use("/universities", universityRouter);
apiRouter.use("/meta", metaRouter);
