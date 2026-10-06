import { z } from "zod";
import { AnnouncementAudience, PostCategory, PostSection, PostType } from "../generated/prisma/enums";
import { POLL_MAX_DURATION_MS, POLL_MIN_DURATION_MS } from "../config/expiry";

export const postCategorySchema = z.enum(
  Object.values(PostCategory) as [PostCategory, ...PostCategory[]],
);

export const postTypeSchema = z.enum(Object.values(PostType) as [PostType, ...PostType[]]);

export const postSectionSchema = z.enum(Object.values(PostSection) as [PostSection, ...PostSection[]]);

/** Which half of the home page each type belongs to. POST is valid in both (the client says). */
export const SECTION_OF_TYPE: Record<Exclude<PostType, "POST">, PostSection> = {
  IMAGE: PostSection.UNILIFE,
  MEETUP: PostSection.UNILIFE,
  CONFESSION: PostSection.UNILIFE,
  ANNOUNCEMENT: PostSection.UNILIFE,
  POLL: PostSection.UNILEARN,
  QUIZ: PostSection.UNILEARN,
  TEAM: PostSection.UNILEARN,
  HACKATHON: PostSection.UNILEARN,
};

/** What clients from before sections understood. A feed request without a section gets only these. */
export const LEGACY_POST_TYPES: PostType[] = [PostType.POST, PostType.POLL, PostType.QUIZ, PostType.ANNOUNCEMENT];

export const MEETUP_CATEGORIES = ["SPORTS", "STUDY", "FOOD", "GAMING", "TRIP", "OTHER"] as const;
export const HACKATHON_MODES = ["ONLINE", "OFFLINE"] as const;
export const POST_IMAGE_ASPECTS = ["1:1", "4:5"] as const;
/** "Find teammate for what?" on a TEAM post. OTHER comes with the author's own words. */
export const TEAM_PURPOSES = ["RESEARCH", "GROUP_PROJECT", "HACKATHON", "COMPETITION", "STARTUP", "OTHER"] as const;

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;

const common = {
  category: postCategorySchema.default(PostCategory.GENERAL),
  title: z.string().trim().max(160).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
};

/** Only the IMAGE type carries a photo. Anything else that sends one is refused, not stripped. */
const noImage = z.undefined({ error: "Photos can only be shared as a UniLife photo post" }).optional();
const noImageInUniLearn = z.undefined({ error: "Photos are not allowed in UniLearn" }).optional();

const skill = z.string().trim().min(1).max(32);
const skills = z
  .array(skill)
  .max(10, "Add at most 10 skills")
  .refine((values) => new Set(values.map((value) => value.toLowerCase())).size === values.length, "Each skill must be different");

/** An ISO timestamp that has not passed yet. */
const futureTime = z.iso
  .datetime({ offset: true, error: "Choose a valid date and time" })
  .refine((value) => new Date(value).getTime() > Date.now(), "Choose a time in the future");

/**
 * When a poll or quiz stops taking votes: an instant between 5 minutes and 30 days from now.
 * Optional, so clients from before expiry keep creating polls that never close.
 */
const votingClosesAt = z.iso
  .datetime({ offset: true, error: "Choose a valid closing time" })
  .refine((value) => new Date(value).getTime() >= Date.now() + POLL_MIN_DURATION_MS - 60_000, "Keep it open for at least 5 minutes")
  .refine((value) => new Date(value).getTime() <= Date.now() + POLL_MAX_DURATION_MS + 60_000, "Close it within 30 days");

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
    /** Absent (every client before sections) means UniLife. */
    section: postSectionSchema.default(PostSection.UNILIFE),
    content: z.string().trim().min(1, "Post cannot be empty").max(5000),
    image: noImage,
  }),
  z.object({
    type: z.literal(PostType.POLL),
    ...common,
    content: question,
    options,
    expiresAt: votingClosesAt.optional(),
    image: noImageInUniLearn,
  }),
  z
    .object({
      type: z.literal(PostType.QUIZ),
      ...common,
      content: question,
      options,
      /** Index into `options`. Stored server-side in quiz_keys; never echoed to other users. */
      correctOptionIndex: z.number().int().min(0),
      expiresAt: votingClosesAt.optional(),
      image: noImageInUniLearn,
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
    image: noImage,
  }),
  z.object({
    type: z.literal(PostType.IMAGE),
    ...common,
    /** The caption; optional. */
    content: z.string().trim().max(2200, "Keep the caption under 2200 characters").default(""),
    image: z.object({
      publicId: z.string().trim().min(1).max(255),
      aspect: z.enum(POST_IMAGE_ASPECTS, { error: "The photo must be 1:1 or 4:5" }),
    }),
  }),
  z.object({
    type: z.literal(PostType.MEETUP),
    ...common,
    title: z.string().trim().min(3, "Say what you are up for").max(160),
    content: z.string().trim().max(2000).default(""),
    meetupCategory: z.enum(MEETUP_CATEGORIES).default("OTHER"),
    location: z.string().trim().max(120).optional(),
    eventAt: futureTime.optional(),
    spots: z.number().int().min(1, "At least 1 spot").max(100, "At most 100 spots").optional(),
    image: noImage,
  }),
  z.object({
    type: z.literal(PostType.CONFESSION),
    ...common,
    title: z.undefined({ error: "Confessions have no title" }).optional(),
    content: z.string().trim().min(1, "Write your confession").max(2000, "Keep it under 2000 characters"),
    image: noImage,
  }),
  z
    .object({
      type: z.literal(PostType.TEAM),
      ...common,
      title: z.string().trim().min(3, "Name the project").max(120),
      content: z.string().trim().min(1, "Describe the project").max(3000),
      skills: skills.min(1, "Add at least one skill you need"),
      spots: z.number().int().min(1, "At least 1 teammate").max(20, "At most 20 teammates"),
      eventAt: futureTime.optional(),
      /** What the teammate is for. Optional: clients from before it send none. */
      purpose: z.enum(TEAM_PURPOSES).optional(),
      /** Required with OTHER, refused otherwise. */
      purposeOther: z.string().trim().min(2, "Say what the team is for").max(60, "Keep it under 60 characters").optional(),
      image: noImageInUniLearn,
    })
    .refine((body) => body.purpose !== "OTHER" || !!body.purposeOther, {
      message: "Say what the team is for",
      path: ["purposeOther"],
    })
    .refine((body) => body.purpose === "OTHER" || body.purposeOther === undefined, {
      message: "Only 'Other' takes your own words",
      path: ["purposeOther"],
    }),
  z
    .object({
      type: z.literal(PostType.HACKATHON),
      ...common,
      title: z.string().trim().min(2, "Name the hackathon").max(120),
      content: z.string().trim().max(3000).default(""),
      eventAt: futureTime,
      mode: z.enum(HACKATHON_MODES),
      /** Including the author. */
      currentMembers: z.number().int().min(1).max(19),
      teamSizeCap: z.number().int().min(2, "A team has at least 2 people").max(20),
      rolesNeeded: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
      skills: skills.default([]),
      image: noImageInUniLearn,
    })
    .refine((body) => body.teamSizeCap > body.currentMembers, {
      message: "The team is already full at that size",
      path: ["teamSizeCap"],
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
  /**
   * UNILIFE / UNILEARN, or ALL (both halves, every type - profiles). Clients from before
   * sections send none and get exactly what they got before: both halves, legacy types only.
   */
  section: z.union([postSectionSchema, z.literal("ALL")]).optional(),
  /** UniLearn only: "mine" (the viewer's department), "all", or a department id. */
  department: z.union([z.enum(["mine", "all"]), z.uuid()]).optional(),
  /** ranked: upranks lift posts (home feed). latest: strictly newest first (profiles). */
  sort: z.enum(["ranked", "latest"]).default("ranked"),
  /** "connections": only posts by the viewer's connections (never confessions). Default everyone. */
  from: z.enum(["everyone", "connections"]).default("everyone"),
});

export const postImageTicketSchema = z.object({
  aspect: z.enum(POST_IMAGE_ASPECTS, { error: "The photo must be 1:1 or 4:5" }),
});

export const joinRequestBodySchema = z.object({
  message: z.string().trim().min(1, "Write a short message").max(500, "Keep it under 500 characters"),
  skills: skills.default([]),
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
export type PostImageTicketBody = z.infer<typeof postImageTicketSchema>;
export type JoinRequestBody = z.infer<typeof joinRequestBodySchema>;
