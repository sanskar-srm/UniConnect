import type { Comment, Department, Post, University, User } from "../generated/prisma/client";

type UserWithRelations = User & {
  university?: University | null;
  department?: Department | null;
};

export function serializeUser(user: UserWithRelations) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    role: user.role,
    verificationStatus: user.verificationStatus,
    graduationYear: user.graduationYear,
    authProviders: user.authProviders,
    createdAt: user.createdAt.toISOString(),
    university: user.university
      ? { id: user.university.id, name: user.university.name, shortName: user.university.shortName }
      : { id: user.universityId },
    department: user.department
      ? { id: user.department.id, name: user.department.name, shortName: user.department.shortName }
      : null,
  };
}

export function serializeAuthor(user: UserWithRelations) {
  return {
    id: user.id,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    verificationStatus: user.verificationStatus,
    department: user.department
      ? { id: user.department.id, shortName: user.department.shortName }
      : null,
  };
}

type PostWithAuthor = Post & { author: UserWithRelations };

export function serializePost(post: PostWithAuthor) {
  return {
    id: post.id,
    category: post.category,
    title: post.title,
    content: post.content,
    tags: post.tags,
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    author: serializeAuthor(post.author),
  };
}

type CommentWithAuthor = Comment & { author: UserWithRelations };

export function serializeComment(comment: CommentWithAuthor) {
  return {
    id: comment.id,
    postId: comment.postId,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    author: serializeAuthor(comment.author),
  };
}

export function serializeUniversity(university: University & { departments?: Department[] }) {
  return {
    id: university.id,
    name: university.name,
    shortName: university.shortName,
    emailDomains: university.emailDomains,
    facultyEmailDomains: university.facultyEmailDomains,
    city: university.city,
    state: university.state,
    country: university.country,
    isPlaceholder: university.isPlaceholder,
    departments: university.departments?.map((department) => ({
      id: department.id,
      name: department.name,
      shortName: department.shortName,
    })),
  };
}
