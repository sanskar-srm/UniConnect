import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

function csv(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback;
  const parts = value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return parts.length > 0 ? parts : fallback;
}

const UNIVERSITY_NAME = process.env.SEED_UNIVERSITY_NAME ?? "SRM Institute of Science and Technology";
const UNIVERSITY_SHORT = process.env.SEED_UNIVERSITY_SHORTNAME ?? "SRMIST";
const STUDENT_DOMAINS = csv(process.env.SEED_STUDENT_DOMAINS, ["srmist.edu.in"]);
const FACULTY_DOMAINS = csv(process.env.SEED_FACULTY_DOMAINS, ["faculty.srmist.edu.in"]);

/**
 * The schools offered at registration, in the order the form lists them. A school with
 * branches makes Branch a required choice for its students; the others have none.
 * Migration 20260924000000_post_types moved existing users off the original
 * CSE/ECE/IT/MECH rows onto these.
 */
const DEPARTMENTS = [
  {
    name: "Engineering",
    shortName: "ENGG",
    branches: [
      { name: "CSE CORE", shortName: "CSE_CORE" },
      { name: "CSE DSAI", shortName: "CSE_DSAI" },
      { name: "CSE CS", shortName: "CSE_CS" },
      { name: "CSE CEDA", shortName: "CSE_CEDA" },
      { name: "CSE AIML", shortName: "CSE_AIML" },
      { name: "Mechanical", shortName: "MECH" },
      { name: "Electrical and Electronics", shortName: "EEE" },
      { name: "Biomedical", shortName: "BME" },
    ],
  },
  { name: "Science and Humanities", shortName: "S&H", branches: [] },
  { name: "Law", shortName: "LAW", branches: [] },
  { name: "Management", shortName: "MGMT", branches: [] },
];

async function main() {
  // users.universityId is NOT NULL, so both of these rows must exist before any signup:
  // the real university for domain-matched accounts, and the placeholder that parks
  // everyone whose email domain does not match a known university.
  const university = await prisma.university.upsert({
    where: { shortName: UNIVERSITY_SHORT },
    update: {
      name: UNIVERSITY_NAME,
      emailDomains: STUDENT_DOMAINS,
      facultyEmailDomains: FACULTY_DOMAINS,
      isActive: true,
    },
    create: {
      name: UNIVERSITY_NAME,
      shortName: UNIVERSITY_SHORT,
      emailDomains: STUDENT_DOMAINS,
      facultyEmailDomains: FACULTY_DOMAINS,
      city: process.env.SEED_UNIVERSITY_CITY ?? "Sonepat",
      state: process.env.SEED_UNIVERSITY_STATE ?? "Haryana",
      country: "India",
    },
  });

  const placeholder = await prisma.university.upsert({
    where: { shortName: "UNAFFILIATED" },
    update: {},
    create: {
      name: "Unaffiliated (pending manual verification)",
      shortName: "UNAFFILIATED",
      emailDomains: [],
      facultyEmailDomains: [],
      isPlaceholder: true,
      country: "India",
    },
  });

  for (const [index, department] of DEPARTMENTS.entries()) {
    const row = await prisma.department.upsert({
      where: {
        universityId_shortName: { universityId: university.id, shortName: department.shortName },
      },
      update: { name: department.name, sortOrder: index + 1 },
      create: {
        name: department.name,
        shortName: department.shortName,
        sortOrder: index + 1,
        universityId: university.id,
      },
    });

    for (const [branchIndex, branch] of department.branches.entries()) {
      await prisma.branch.upsert({
        where: { departmentId_shortName: { departmentId: row.id, shortName: branch.shortName } },
        update: { name: branch.name, sortOrder: branchIndex + 1 },
        create: { ...branch, sortOrder: branchIndex + 1, departmentId: row.id },
      });
    }
  }

  const departmentCount = await prisma.department.count({ where: { universityId: university.id } });
  const branchCount = await prisma.branch.count({
    where: { department: { universityId: university.id } },
  });

  console.log("Seed complete:");
  console.log(`  university  : ${university.name} (${university.shortName}) -> ${university.id}`);
  console.log(`  domains     : student=${STUDENT_DOMAINS.join(", ")} faculty=${FACULTY_DOMAINS.join(", ")}`);
  console.log(`  departments : ${departmentCount} (${branchCount} branches)`);
  console.log(`  placeholder : ${placeholder.shortName} -> ${placeholder.id}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
