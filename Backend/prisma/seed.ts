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

const DEPARTMENTS = [
  { name: "Computer Science and Engineering", shortName: "CSE" },
  { name: "Electronics and Communication Engineering", shortName: "ECE" },
  { name: "Information Technology", shortName: "IT" },
  { name: "Mechanical Engineering", shortName: "MECH" },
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

  for (const department of DEPARTMENTS) {
    await prisma.department.upsert({
      where: {
        universityId_shortName: { universityId: university.id, shortName: department.shortName },
      },
      update: { name: department.name },
      create: { ...department, universityId: university.id },
    });
  }

  const departmentCount = await prisma.department.count({ where: { universityId: university.id } });

  console.log("Seed complete:");
  console.log(`  university  : ${university.name} (${university.shortName}) -> ${university.id}`);
  console.log(`  domains     : student=${STUDENT_DOMAINS.join(", ")} faculty=${FACULTY_DOMAINS.join(", ")}`);
  console.log(`  departments : ${departmentCount}`);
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
