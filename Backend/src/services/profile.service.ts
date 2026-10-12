import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { confirmAvatarUpload, createAvatarUploadTicket, destroyImage } from "../lib/cloudinary";
import { ApiError } from "../lib/errors";
import { serializeUser } from "../lib/serializers";
import type { SaveProfileBody } from "../schemas/profile.schema";
import { UserRole, VerificationStatus } from "../generated/prisma/enums";
import type { User } from "../generated/prisma/client";

const userInclude = {
  university: true,
  department: true,
  branch: true,
  // The newest consent decides whether the app must ask again (serializeUser -> consent).
  consents: { orderBy: { acceptedAt: "desc" }, take: 1 },
} as const;

export function createPhotoUploadTicket(userId: string) {
  return createAvatarUploadTicket(userId);
}

/**
 * The role a profile may carry is decided by email verification, never by the form:
 * a faculty-domain account is FACULTY, everyone else is STUDENT. The setup screen asks the
 * user to pick, and this checks the pick against that - so choosing "Faculty" cannot mint
 * a Faculty badge. After setup the role cannot be changed through this endpoint at all.
 */
function assertRoleChoice(user: User, requested: SaveProfileBody["role"]) {
  const completed = user.profileCompletedAt !== null;

  if (!completed && !requested) {
    throw ApiError.badRequest("Choose whether this is a Student or Faculty profile");
  }
  if (!requested || requested === user.role) return;

  if (completed) {
    throw ApiError.forbidden("Your role cannot be changed from Edit Profile");
  }
  if (requested === UserRole.FACULTY) {
    throw ApiError.forbidden(
      user.verificationStatus === VerificationStatus.VERIFIED_STUDENT
        ? "Faculty profiles need an account verified with a faculty university email. Yours was verified as a student."
        : "Faculty profiles need an account verified with a faculty university email.",
    );
  }
  throw ApiError.forbidden(
    "This account was verified as faculty by its university email, so its profile must be a faculty profile.",
  );
}

async function resolveDepartment(universityId: string, departmentId: string | null | undefined) {
  const available = await prisma.department.count({ where: { universityId } });

  if (!departmentId) {
    // Placeholder universities (unverified accounts) have no departments to choose from.
    if (available > 0) throw ApiError.badRequest("Choose your department");
    return null;
  }

  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    include: { branches: { select: { id: true } } },
  });
  if (!department || department.universityId !== universityId) {
    throw ApiError.badRequest("That department does not belong to your university");
  }
  return department;
}

type ResolvedDepartment = Awaited<ReturnType<typeof resolveDepartment>>;

/**
 * The role-specific half of the form. The role is the account's own (from its verified email
 * domain), so a student cannot submit faculty fields to look like faculty, and vice versa.
 * Branch depends on the department: required when it has branches, impossible when it has none.
 */
function roleFields(user: User, body: SaveProfileBody, department: ResolvedDepartment) {
  if (user.role === UserRole.FACULTY) {
    if (body.branchId) throw ApiError.badRequest("Faculty profiles do not have a branch");
    if (!body.namePrefix) throw ApiError.badRequest("Choose your prefix");
    if (!body.designation) throw ApiError.badRequest("Choose your designation");
    return { branchId: null, namePrefix: body.namePrefix, designation: body.designation };
  }

  if (body.namePrefix || body.designation) {
    throw ApiError.badRequest("Prefix and designation are part of faculty profiles only");
  }

  const branchIds = department?.branches.map((branch) => branch.id) ?? [];
  if (branchIds.length === 0) {
    if (body.branchId) throw ApiError.badRequest("That department has no branches to choose from");
    return { branchId: null, namePrefix: null, designation: null };
  }
  if (!body.branchId) throw ApiError.badRequest("Choose your branch");
  if (!branchIds.includes(body.branchId)) {
    throw ApiError.badRequest("That branch does not belong to the department you chose");
  }
  return { branchId: body.branchId, namePrefix: null, designation: null };
}

/**
 * Creates (first save) or updates the caller's own profile. There is no user id in the
 * request: the row written is always the authenticated account's.
 *
 * Photo replacement is ordered so a failure can never leave a broken profile: the new
 * upload is confirmed with Cloudinary first, the row is updated second, and only after
 * that succeeds is the previous photo deleted. If the row update fails, the new upload
 * is deleted instead and the old photo stays.
 */
/**
 * Date of birth is required for students (since 6 Oct 2026): a save must send one, or keep one
 * already stored. Students registered before then are not locked out - the app prompts them
 * (`needsDateOfBirth` on /auth/me) - but their next profile save has to include it.
 */
function assertDateOfBirth(user: User, body: SaveProfileBody) {
  if (user.role !== UserRole.STUDENT) return;
  const after = body.dateOfBirth === undefined ? user.dateOfBirth : body.dateOfBirth;
  if (!after) throw ApiError.badRequest("Add your date of birth", [{ field: "dateOfBirth", message: "Add your date of birth" }]);
}

export async function saveProfile(user: User, body: SaveProfileBody) {
  assertRoleChoice(user, body.role);
  assertDateOfBirth(user, body);
  const department = await resolveDepartment(user.universityId, body.departmentId);
  const fields = roleFields(user, body, department);

  let photo: { url: string; publicId: string } | null = null;
  if (body.photoPublicId) {
    photo = await confirmAvatarUpload(body.photoPublicId, user.id);
  } else if (env.photoUploadsEnabled && !user.avatarUrl) {
    throw ApiError.badRequest("Add a profile photo");
  }

  let updated;
  try {
    updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: body.fullName.trim(),
        ...(body.dateOfBirth !== undefined
          ? { dateOfBirth: body.dateOfBirth ? new Date(`${body.dateOfBirth}T00:00:00Z`) : null }
          : {}),
        ...(body.bio !== undefined ? { bio: body.bio?.trim() || null } : {}),
        gender: body.gender,
        departmentId: department?.id ?? null,
        ...fields,
        ...(photo ? { avatarUrl: photo.url, avatarPublicId: photo.publicId } : {}),
        ...(user.profileCompletedAt ? {} : { profileCompletedAt: new Date() }),
      },
      include: userInclude,
    });
  } catch (error) {
    if (photo) void destroyImage(photo.publicId);
    throw error;
  }

  if (photo && user.avatarPublicId && user.avatarPublicId !== photo.publicId) {
    void destroyImage(user.avatarPublicId);
  }

  return serializeUser(updated);
}
