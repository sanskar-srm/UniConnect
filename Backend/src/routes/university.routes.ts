import { Router } from "express";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { serializeUniversity } from "../lib/serializers";
import { validate, validatedParams } from "../middleware/validate";
import { idParamSchema, type IdParam } from "../schemas/post.schema";
import { PostCategory } from "../generated/prisma/enums";

export const universityRouter: Router = Router();

// Public on purpose: the signup form needs this list before any token exists.
universityRouter.get("/", async (_req, res) => {
  const universities = await prisma.university.findMany({
    where: { isActive: true, isPlaceholder: false },
    include: { departments: { orderBy: { name: "asc" } } },
    orderBy: { name: "asc" },
  });

  res.status(200).json({ data: universities.map(serializeUniversity) });
});

universityRouter.get("/:id/departments", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);

  const university = await prisma.university.findUnique({
    where: { id },
    include: { departments: { orderBy: { name: "asc" } } },
  });

  if (!university) throw ApiError.notFound("University not found");

  res.status(200).json({
    data: university.departments.map((department) => ({
      id: department.id,
      name: department.name,
      shortName: department.shortName,
    })),
  });
});

export const metaRouter: Router = Router();

metaRouter.get("/categories", (_req, res) => {
  res.status(200).json({ data: Object.values(PostCategory) });
});
