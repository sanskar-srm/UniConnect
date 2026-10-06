/**
 * Fixtures shared by the smoke suites.
 *
 * Sign-up only accepts university email domains, so an unverified account can no longer be
 * created through the API - but such accounts can still exist (created before the domain
 * rule), and the guards that stop them posting or messaging must stay tested. The suites
 * create one directly in the database and mint it an access token with the server's own
 * signing code, exactly as a real session would carry.
 */
import "dotenv/config";
import type { Client } from "pg";
import { signAccessToken } from "../src/lib/jwt";

export interface LegacyAccount {
  id: string;
  token: string;
  email: string;
  name: string;
}

/** A pre-domain-rule account parked at the placeholder university, pending manual verification. */
export async function createLegacyOutsider(db: Client, email: string, name: string): Promise<LegacyAccount> {
  const university = await db.query<{ id: string }>(
    `SELECT id FROM universities WHERE "isPlaceholder" = true LIMIT 1`,
  );
  const universityId = university.rows[0]?.id;
  if (!universityId) throw new Error("No placeholder university - run npm run db:seed");

  const inserted = await db.query<{ id: string }>(
    `INSERT INTO users (id, email, "fullName", role, "verificationStatus", "universityId", "authProviders",
                        "profileCompletedAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, 'STUDENT', 'PENDING_MANUAL_VERIFICATION', $3, '{EMAIL}', now(), now())
     RETURNING id`,
    [email, name, universityId],
  );
  const id = inserted.rows[0]!.id;

  const token = signAccessToken({
    sub: id,
    email,
    role: "STUDENT",
    verificationStatus: "PENDING_MANUAL_VERIFICATION",
    universityId,
  });
  return { id, token, email, name };
}

type Call = (
  method: string,
  path: string,
  options?: { body?: unknown; token?: string },
) => Promise<{ status: number; json: any }>;

export interface Department {
  id: string;
  name: string;
  shortName: string;
  branches: { id: string; name: string; shortName: string }[];
}

/** The registration picker data: GET /universities/:id/departments for the caller's university. */
export async function departmentsFor(call: Call, universityId: string): Promise<Department[]> {
  const response = await call("GET", `/universities/${universityId}/departments`);
  return response.json?.data ?? [];
}

/**
 * Completes registration for a freshly verified account with the smallest valid form for its
 * role, so it behaves like a real registered member (searchable, routed past registration).
 * Requires photo upload to be off on the target server, as it is for the smoke instances.
 */
export async function register(
  call: Call,
  account: { token: string; user: any },
  name: string,
  overrides: Record<string, unknown> = {},
): Promise<any> {
  const departments = await departmentsFor(call, account.user.university.id);
  const department = departments.find((item) => item.branches.length > 0) ?? departments[0];
  const faculty = account.user.role === "FACULTY";

  const body = {
    role: account.user.role,
    fullName: name,
    gender: "PREFER_NOT_TO_SAY",
    departmentId: department?.id ?? null,
    ...(faculty
      ? { namePrefix: "DR", designation: "ASSISTANT_PROFESSOR" }
      : // Date of birth is required for students since 6 Oct 2026.
        { branchId: department?.branches[0]?.id ?? null, dateOfBirth: "2004-05-01" }),
    ...overrides,
  };

  const response = await call("PUT", "/users/me/profile", { token: account.token, body });
  if (response.status !== 200) {
    throw new Error(`registration failed for ${name}: ${JSON.stringify(response.json)}`);
  }
  return response.json.data.user;
}
