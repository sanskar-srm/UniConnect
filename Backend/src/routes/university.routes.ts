import { Router } from "express";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { serializeUniversity } from "../lib/serializers";
import { z } from "zod";
import { validate, validatedParams, validatedQuery } from "../middleware/validate";
import {
  idParamSchema,
  LEGACY_POST_TYPES,
  postSectionSchema,
  SECTION_OF_TYPE,
  type IdParam,
} from "../schemas/post.schema";
import { PostCategory, PostType } from "../generated/prisma/enums";

/** Registration pickers list departments and branches in their configured order. */
const departmentOrder = [{ sortOrder: "asc" as const }, { name: "asc" as const }];

export const universityRouter: Router = Router();

// Public on purpose: the signup form needs this list before any token exists.
universityRouter.get("/", async (_req, res) => {
  const universities = await prisma.university.findMany({
    where: { isActive: true, isPlaceholder: false },
    include: { departments: { orderBy: departmentOrder } },
    orderBy: { name: "asc" },
  });

  res.status(200).json({ data: universities.map(serializeUniversity) });
});

universityRouter.get("/:id/departments", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);

  const university = await prisma.university.findUnique({
    where: { id },
    include: {
      departments: { orderBy: departmentOrder, include: { branches: { orderBy: departmentOrder } } },
    },
  });

  if (!university) throw ApiError.notFound("University not found");

  // Branches ride along with their department: the registration form shows Branch only for a
  // department that has some, so the dependency lives in the data rather than in the app.
  res.status(200).json({
    data: university.departments.map((department) => ({
      id: department.id,
      name: department.name,
      shortName: department.shortName,
      branches: department.branches.map((branch) => ({
        id: branch.id,
        name: branch.name,
        shortName: branch.shortName,
      })),
    })),
  });
});

export const metaRouter: Router = Router();

metaRouter.get("/categories", (_req, res) => {
  res.status(200).json({ data: Object.values(PostCategory) });
});

const postTypesQuerySchema = z.object({ section: postSectionSchema.optional() });

/**
 * Post types for the feed filter. With ?section= the types of that half of the home page;
 * without it, the four types clients from before sections know (their filter sheet would
 * otherwise show types it cannot render).
 */
metaRouter.get("/post-types", validate({ query: postTypesQuerySchema }), (req, res) => {
  const { section } = validatedQuery<z.infer<typeof postTypesQuerySchema>>(req);
  const types = section
    ? Object.values(PostType).filter(
        (type) => type === PostType.POST || SECTION_OF_TYPE[type as Exclude<PostType, "POST">] === section,
      )
    : LEGACY_POST_TYPES;
  res.status(200).json({ data: types });
});
