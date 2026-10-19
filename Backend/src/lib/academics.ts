import { prisma } from "../db/prisma";

/**
 * The university's departments and the courses (branches) under them, as the library's filters
 * use them - plus the best-effort reading of the free text that the Exclutch documents carry
 * instead of a department.
 *
 * The catalogue is the same one registration uses, read from Postgres, so a library filter can
 * never offer a department that the rest of the app does not have. It is cached: this list
 * changes about once a year.
 */

export interface AcademicRef {
  id: string;
  name: string;
  shortName: string;
}

export interface DepartmentNode extends AcademicRef {
  courses: AcademicRef[];
}

interface Catalogue {
  departments: DepartmentNode[];
  /** Flattened for id lookups. */
  courseById: Map<string, { course: AcademicRef; department: AcademicRef }>;
  departmentById: Map<string, DepartmentNode>;
}

const CACHE_TTL_MS = 10 * 60_000;
let cache: { at: number; value: Catalogue } | null = null;

export async function academicCatalogue(): Promise<Catalogue> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;

  const departments = await prisma.department.findMany({
    where: { university: { isActive: true, isPlaceholder: false } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { branches: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } },
  });

  const nodes: DepartmentNode[] = departments.map((department) => ({
    id: department.id,
    name: department.name,
    shortName: department.shortName,
    courses: department.branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      shortName: branch.shortName,
    })),
  }));

  const courseById = new Map<string, { course: AcademicRef; department: AcademicRef }>();
  const departmentById = new Map<string, DepartmentNode>();
  for (const node of nodes) {
    departmentById.set(node.id, node);
    for (const course of node.courses) {
      courseById.set(course.id, { course, department: { id: node.id, name: node.name, shortName: node.shortName } });
    }
  }

  const value: Catalogue = { departments: nodes, courseById, departmentById };
  cache = { at: Date.now(), value };
  return value;
}

/** Called after anything that could change departments or branches (there is no such route yet). */
export function clearAcademicCache(): void {
  cache = null;
}

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** Words that say nothing about which department a document belongs to. */
const IGNORED = new Set(["b", "tech", "btech", "be", "bachelor", "of", "and", "the", "in", "sem", "semester"]);

/**
 * Words that name a department on their own, for text that gives no course. Deliberately
 * short: every CSE-ish word belongs to Engineering at this university, and anything less
 * obvious (for example "BCA", which is not a course here) is left unlabelled rather than
 * guessed into the wrong department.
 */
const DEPARTMENT_ALIASES: Record<string, string> = {
  cse: "ENGG",
  cs: "ENGG",
  it: "ENGG",
  ece: "ENGG",
  eee: "ENGG",
  mech: "ENGG",
  civil: "ENGG",
  engineering: "ENGG",
  engg: "ENGG",
  law: "LAW",
  llb: "LAW",
  management: "MGMT",
  mba: "MGMT",
  bba: "MGMT",
};

/**
 * Reads a department and a course out of the free text an Exclutch document carries in its
 * `branch` field ("B.Tech. CSE DSAI", "cs", "Other", ""). A course is matched only when every
 * one of its short-name tokens appears in the text, so "B.Tech. CSE DSAI" matches CSE_DSAI but
 * "B.Tech. CSE Others" matches no course at all and keeps only its department. Whatever cannot
 * be read stays null, and the app shows it as not labelled.
 */
export function readAcademics(
  text: string | null | undefined,
  catalogue: Catalogue,
): { department: AcademicRef | null; course: AcademicRef | null } {
  if (!text) return { department: null, course: null };

  const tokens = new Set(words(text).filter((word) => !IGNORED.has(word)));
  if (tokens.size === 0) return { department: null, course: null };

  for (const node of catalogue.departments) {
    for (const course of node.courses) {
      const needed = words(course.shortName).filter((word) => !IGNORED.has(word));
      if (needed.length > 0 && needed.every((word) => tokens.has(word))) {
        return {
          department: { id: node.id, name: node.name, shortName: node.shortName },
          course,
        };
      }
    }
  }

  for (const token of tokens) {
    const shortName = DEPARTMENT_ALIASES[token];
    if (!shortName) continue;
    const node = catalogue.departments.find((department) => department.shortName === shortName);
    if (node) return { department: { id: node.id, name: node.name, shortName: node.shortName }, course: null };
  }

  return { department: null, course: null };
}
