import { z } from "zod";
import { PostCategory } from "../generated/prisma/enums";

export const postCategorySchema = z.enum(
  Object.values(PostCategory) as [PostCategory, ...PostCategory[]],
);

export const createPostSchema = z.object({
  category: postCategorySchema.default(PostCategory.GENERAL),
  title: z.string().trim().max(160).optional(),
  content: z.string().trim().min(1, "Post cannot be empty").max(5000),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
});

export const feedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().min(1).optional(),
  category: postCategorySchema.optional(),
  authorId: z.uuid().optional(),
});

export const commentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(30),
  cursor: z.string().min(1).optional(),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

export const idParamSchema = z.object({
  id: z.uuid("Expected a UUID"),
});

export type CreatePostBody = z.infer<typeof createPostSchema>;
export type FeedQuery = z.infer<typeof feedQuerySchema>;
export type CommentsQuery = z.infer<typeof commentsQuerySchema>;
export type CreateCommentBody = z.infer<typeof createCommentSchema>;
export type IdParam = z.infer<typeof idParamSchema>;
