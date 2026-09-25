import { z } from "zod";
import { AnnouncementAudience, PostCategory, PostType } from "../generated/prisma/enums";

export const postCategorySchema = z.enum(
  Object.values(PostCategory) as [PostCategory, ...PostCategory[]],
);

export const postTypeSchema = z.enum(Object.values(PostType) as [PostType, ...PostType[]]);

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;

const common = {
  category: postCategorySchema.default(PostCategory.GENERAL),
  title: z.string().trim().max(160).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
};

const question = z.string().trim().min(1, "Write the question").max(500, "Keep the question under 500 characters");

const options = z
  .array(z.string().trim().min(1, "Options cannot be empty").max(200, "Keep each option under 200 characters"))
  .min(MIN_OPTIONS, `Add at least ${MIN_OPTIONS} options`)
  .max(MAX_OPTIONS, `Add at most ${MAX_OPTIONS} options`)
  .refine(
    (values) => new Set(values.map((value) => value.toLowerCase())).size === values.length,
    "Each option must be different",
  );

const createByType = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(PostType.POST),
    ...common,
    content: z.string().trim().min(1, "Post cannot be empty").max(5000),
  }),
  z.object({
    type: z.literal(PostType.POLL),
    ...common,
    content: question,
    options,
  }),
  z
    .object({
      type: z.literal(PostType.QUIZ),
      ...common,
      content: question,
      options,
      /** Index into `options`. Stored server-side in quiz_keys; never echoed to other users. */
      correctOptionIndex: z.number().int().min(0),
    })
    .refine((body) => body.correctOptionIndex < body.options.length, {
      message: "Choose which option is correct",
      path: ["correctOptionIndex"],
    }),
  z.object({
    type: z.literal(PostType.ANNOUNCEMENT),
    ...common,
    content: z.string().trim().min(1, "Announcement cannot be empty").max(5000),
    audience: z.enum(Object.values(AnnouncementAudience) as [AnnouncementAudience, ...AnnouncementAudience[]]),
  }),
]);

/** A body without `type` is a normal post - that is what every client sent before post types. */
export const createPostSchema = z.preprocess(
  (value) =>
    value !== null && typeof value === "object" && !("type" in value)
      ? { ...(value as Record<string, unknown>), type: PostType.POST }
      : value,
  createByType,
);

export const feedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().min(1).optional(),
  category: postCategorySchema.optional(),
  type: postTypeSchema.optional(),
  authorId: z.uuid().optional(),
  /** ranked: upranks lift posts (home feed). latest: strictly newest first (profiles). */
  sort: z.enum(["ranked", "latest"]).default("ranked"),
});

export const commentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(30),
  cursor: z.string().min(1).optional(),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

export const chooseOptionSchema = z.object({
  optionId: z.uuid("Choose an option"),
});

export const idParamSchema = z.object({
  id: z.uuid("Expected a UUID"),
});

export type CreatePostBody = z.infer<typeof createByType>;
export type FeedQuery = z.infer<typeof feedQuerySchema>;
export type CommentsQuery = z.infer<typeof commentsQuerySchema>;
export type CreateCommentBody = z.infer<typeof createCommentSchema>;
export type ChooseOptionBody = z.infer<typeof chooseOptionSchema>;
export type IdParam = z.infer<typeof idParamSchema>;
