/**
 * Star ratings and shared-link lookup for UniLearn's library (19 Oct 2026).
 *
 *   npm run smoke:library-rating      (afterwards: npm run db:clean-test)
 *
 * Deliberately separate from `smoke:library`: that suite needs BOTH Mongo clusters, while
 * this one needs only the read-only Exclutch archive and Postgres, so ratings stay testable
 * while our own uploads cluster is unreachable.
 *
 * **Read-only against Exclutch.** Nothing here writes to that database. Ratings are rows in
 * this project's Postgres, keyed by (source, documentId) - see `libraryRating.service.ts`.
 * The rows it does create are throwaway students and their ratings; `npm run db:clean-test`
 * removes them.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { disconnectLibrary } from "../src/db/mongo";
import { register } from "./smoke-kit";

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}`, detail !== undefined ? JSON.stringify(detail).slice(0, 600) : "");
  }
}

const PORT = 4312;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const BASE = `http://localhost:${PORT}`;
const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();

async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any }> {
  const response = await fetch(`${BASE}${PREFIX}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: response.status, json };
}

/** A throwaway verified student: the library is members-only. */
async function student(label: string): Promise<{ id: string; token: string }> {
  const email = `smoke.student.rate${label}.${Date.now()}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", {
    body: { email, code: requested.json?.data?.devCode },
  });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  const token = verified.json.data.tokens.accessToken as string;
  await register(call, { token, user: verified.json.data.user }, `Rating Smoke ${label}`);
  return { id: verified.json.data.user.id as string, token };
}

async function startServer(): Promise<ChildProcess> {
  const server = spawn("npx", ["tsx", "src/index.ts"], {
    env: { ...process.env, PORT: String(PORT), OTP_EXPOSE_IN_RESPONSE: "true", NODE_ENV: "development" },
    stdio: "ignore",
    shell: true,
  });

  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return server;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("the API never became healthy");
}

async function main() {
  console.log("\nLibrary ratings and shared links\n");
  const server = await startServer();

  try {
    const alice = await student("a");
    const bob = await student("b");

    // ------------------------------------------------ a document to rate
    const shelf = await call("GET", "/library?kind=notes&limit=5", { token: alice.token });
    check("the notes shelf lists documents", shelf.status === 200 && shelf.json?.data?.length > 0, shelf.json);

    const archived = (shelf.json?.data ?? []).find((row: any) => row.source === "exclutch");
    if (!archived) throw new Error("no archived document to rate - is EXCLUTCH_MONGODB_URI set?");
    const path = `/library/documents/exclutch/${archived.id}`;

    check("a listed document carries a rating block", archived.rating !== undefined, archived.rating);

    // ------------------------------------------------ one document by id (what a link opens)
    const byId = await call("GET", path, { token: alice.token });
    check("a shared link resolves to the document", byId.status === 200 && byId.json?.data?.id === archived.id, byId.json);
    check(
      "an unrated document says so rather than scoring 0",
      byId.json?.data?.rating?.average === null && byId.json?.data?.rating?.count === 0,
      byId.json?.data?.rating,
    );

    const missing = await call("GET", "/library/documents/exclutch/000000000000000000000000", { token: alice.token });
    check("a link to a document that is gone is a 404", missing.status === 404, missing.json);

    const badSource = await call("GET", `/library/documents/nonsense/${archived.id}`, { token: alice.token });
    check("an unknown source is refused", badSource.status === 400, badSource.json);

    // ------------------------------------------------ rating
    const outOfRange = await call("PUT", `${path}/rating`, { token: alice.token, body: { stars: 6 } });
    check("6 stars is refused", outOfRange.status === 400, outOfRange.json);
    const zero = await call("PUT", `${path}/rating`, { token: alice.token, body: { stars: 0 } });
    check("0 stars is refused", zero.status === 400, zero.json);

    const first = await call("PUT", `${path}/rating`, { token: alice.token, body: { stars: 5 } });
    check(
      "five stars from one member averages 5",
      first.status === 200 && first.json?.data?.average === 5 && first.json?.data?.count === 1,
      first.json,
    );
    check("the rater sees their own star", first.json?.data?.viewerStars === 5, first.json?.data);

    const second = await call("PUT", `${path}/rating`, { token: bob.token, body: { stars: 4 } });
    check(
      "a second member moves the average to 4.5",
      second.json?.data?.average === 4.5 && second.json?.data?.count === 2,
      second.json,
    );

    // The point of the primary key: rating again replaces your own star.
    const again = await call("PUT", `${path}/rating`, { token: alice.token, body: { stars: 2 } });
    check(
      "re-rating replaces that member's star instead of adding one",
      again.json?.data?.count === 2 && again.json?.data?.average === 3,
      again.json,
    );

    const bobSees = await call("GET", path, { token: bob.token });
    check(
      "each member sees the shared average and their own star",
      bobSees.json?.data?.rating?.average === 3 && bobSees.json?.data?.rating?.viewerStars === 4,
      bobSees.json?.data?.rating,
    );

    // ------------------------------------------------ the shelf shows it too
    const reshelf = await call("GET", "/library?kind=notes&limit=5", { token: alice.token });
    const rated = (reshelf.json?.data ?? []).find((row: any) => row.id === archived.id);
    check(
      "the listing carries the rating without another request",
      rated?.rating?.average === 3 && rated?.rating?.count === 2 && rated?.rating?.viewerStars === 2,
      rated?.rating,
    );
  } finally {
    server.kill();
    await disconnectLibrary();
  }

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed === 0 ? 0 : 1);
}

void main();
