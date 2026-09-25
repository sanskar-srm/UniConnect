/**
 * End-to-end smoke test against a RUNNING server.
 *   npm run dev          (terminal 1)
 *   npm run smoke        (terminal 2)
 *
 * Exercises the full P0 slice: signup -> OTP -> feed write/read -> comment ->
 * refresh rotation -> logout -> proof that the revoked refresh token is dead.
 */
import "dotenv/config";
import { Client } from "pg";
import { createLegacyOutsider } from "./smoke-kit";

const BASE = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const API = `${BASE}${PREFIX}`;

const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
const stamp = Date.now();
const studentEmail = `smoke.student.${stamp}@${STUDENT_DOMAIN}`;
const outsiderEmail = `smoke.outsider.${stamp}@gmail.com`;

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}`, detail !== undefined ? JSON.stringify(detail) : "");
  }
}

async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any }> {
  const response = await fetch(`${API}${path}`, {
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

async function section(title: string) {
  console.log(`\n${title}`);
}

async function main() {
  console.log(`Smoke testing ${API}`);

  await section("health + public metadata");
  const health = await fetch(`${BASE}/health`).then((r) => r.json());
  check("GET /health reports database up", health.database === "up", health);

  const config = await call("GET", "/auth/config");
  check("GET /auth/config returns 200", config.status === 200, config.json);
  check(
    "OTP is exposed in responses (dev mode)",
    config.json?.data?.otpExposedInResponse === true,
    config.json?.data,
  );

  const universities = await call("GET", "/universities");
  check("GET /universities returns seeded rows", (universities.json?.data?.length ?? 0) > 0);
  const seededUniversity = universities.json?.data?.[0];
  check("seeded university exposes a department", (seededUniversity?.departments?.length ?? 0) > 0);

  await section("signup with a university domain");
  const signup = await call("POST", "/auth/otp/request", {
    body: { email: studentEmail, fullName: "Smoke Student" },
  });
  check("POST /auth/otp/request returns 200", signup.status === 200, signup.json);
  check("purpose is SIGNUP for a new email", signup.json?.data?.purpose === "SIGNUP");
  const code = signup.json?.data?.devCode as string | undefined;
  check("devCode was returned for local testing", Boolean(code));

  const wrongCode = await call("POST", "/auth/otp/verify", {
    body: { email: studentEmail, code: code === "000000" ? "111111" : "000000" },
  });
  check("a wrong OTP is rejected with 400", wrongCode.status === 400, wrongCode.json);

  const verified = await call("POST", "/auth/otp/verify", {
    body: { email: studentEmail, code },
  });
  check("POST /auth/otp/verify returns 200", verified.status === 200, verified.json);
  check(
    "university domain produced VERIFIED_STUDENT",
    verified.json?.data?.user?.verificationStatus === "VERIFIED_STUDENT",
    verified.json?.data?.user,
  );

  const accessToken = verified.json?.data?.tokens?.accessToken as string;
  const refreshToken = verified.json?.data?.tokens?.refreshToken as string;
  check("access + refresh tokens issued", Boolean(accessToken && refreshToken));

  const replay = await call("POST", "/auth/otp/verify", { body: { email: studentEmail, code } });
  check("the same OTP cannot be redeemed twice", replay.status === 400, replay.json);

  await section("auth guards");
  const noToken = await call("GET", "/posts");
  check("GET /posts without a token is 401", noToken.status === 401, noToken.json);

  const badToken = await call("GET", "/posts", { token: "not-a-real-token" });
  check("GET /posts with a junk token is 401", badToken.status === 401);

  const me = await call("GET", "/auth/me", { token: accessToken });
  check("GET /auth/me returns the signed-in user", me.json?.data?.user?.email === studentEmail);

  await section("non-university domains are turned away; legacy unverified accounts stay read-only");
  const outsiderRequest = await call("POST", "/auth/otp/request", {
    body: { email: outsiderEmail, fullName: "Smoke Outsider" },
  });
  check(
    "gmail.com cannot sign up (400, unsupported domain)",
    outsiderRequest.status === 400 && outsiderRequest.json?.error?.details?.reason === "UNSUPPORTED_EMAIL_DOMAIN",
    outsiderRequest.json,
  );

  // Accounts created before the domain rule can still exist; they must stay unable to post.
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  const outsiderToken = (await createLegacyOutsider(db, outsiderEmail, "Smoke Outsider")).token;
  await db.end();
  const outsiderPost = await call("POST", "/posts", {
    token: outsiderToken,
    body: { category: "GENERAL", content: "should be blocked" },
  });
  check("unverified user cannot post (403)", outsiderPost.status === 403, outsiderPost.json);

  await section("feed");
  const emptyPost = await call("POST", "/posts", {
    token: accessToken,
    body: { category: "GENERAL", content: "   " },
  });
  check("empty post content is rejected (400)", emptyPost.status === 400, emptyPost.json);

  const created = await call("POST", "/posts", {
    token: accessToken,
    body: {
      category: "DSA",
      title: "Smoke test post",
      content: "Binary search on answers - anyone have practice problems?",
      tags: ["dsa", "practice"],
    },
  });
  check("POST /posts returns 201", created.status === 201, created.json);
  const postId = created.json?.data?.id as string;

  for (let i = 0; i < 3; i += 1) {
    await call("POST", "/posts", {
      token: accessToken,
      body: { category: "GENERAL", content: `pagination filler ${i}` },
    });
  }

  const feed = await call("GET", "/posts?limit=2", { token: accessToken });
  check("GET /posts returns a page of 2", feed.json?.data?.length === 2, feed.json?.pagination);
  check("cursor is returned when more pages exist", Boolean(feed.json?.pagination?.nextCursor));

  const page2 = await call(
    "GET",
    `/posts?limit=2&cursor=${encodeURIComponent(feed.json?.pagination?.nextCursor)}`,
    { token: accessToken },
  );
  const firstPageIds = new Set((feed.json?.data ?? []).map((p: any) => p.id));
  const overlap = (page2.json?.data ?? []).some((p: any) => firstPageIds.has(p.id));
  check("second page does not repeat the first page", !overlap);

  const filtered = await call("GET", "/posts?category=DSA", { token: accessToken });
  check(
    "category filter only returns DSA posts",
    (filtered.json?.data ?? []).every((p: any) => p.category === "DSA"),
  );

  const detail = await call("GET", `/posts/${postId}`, { token: accessToken });
  check("GET /posts/:id returns the post", detail.json?.data?.id === postId);

  const badId = await call("GET", "/posts/not-a-uuid", { token: accessToken });
  check("a non-UUID post id is rejected (400)", badId.status === 400);

  await section("comments");
  const comment = await call("POST", `/posts/${postId}/comments`, {
    token: accessToken,
    body: { content: "Try the classic aggressive-cows problem." },
  });
  check("POST /posts/:id/comments returns 201", comment.status === 201, comment.json);

  const comments = await call("GET", `/posts/${postId}/comments`, { token: accessToken });
  check("comments list contains the new comment", comments.json?.data?.length === 1);

  const detailAfter = await call("GET", `/posts/${postId}`, { token: accessToken });
  check("commentCount was incremented", detailAfter.json?.data?.commentCount === 1);

  await section("refresh rotation + logout");
  const refreshed = await call("POST", "/auth/refresh", { body: { refreshToken } });
  check("POST /auth/refresh returns 200", refreshed.status === 200, refreshed.json);
  const newRefresh = refreshed.json?.data?.tokens?.refreshToken as string;
  check("a NEW refresh token was issued (rotation)", Boolean(newRefresh) && newRefresh !== refreshToken);

  const reuse = await call("POST", "/auth/refresh", { body: { refreshToken } });
  check("replaying the old refresh token is rejected (401)", reuse.status === 401, reuse.json);

  const afterReuse = await call("POST", "/auth/refresh", { body: { refreshToken: newRefresh } });
  check(
    "reuse detection burned the whole family (401)",
    afterReuse.status === 401,
    afterReuse.json,
  );

  const relogin = await call("POST", "/auth/otp/request", { body: { email: studentEmail } });
  check("returning user gets purpose LOGIN", relogin.json?.data?.purpose === "LOGIN");
  const relogged = await call("POST", "/auth/otp/verify", {
    body: { email: studentEmail, code: relogin.json?.data?.devCode },
  });
  const finalRefresh = relogged.json?.data?.tokens?.refreshToken as string;

  const loggedOut = await call("POST", "/auth/logout", { body: { refreshToken: finalRefresh } });
  check("POST /auth/logout returns 200", loggedOut.status === 200);

  const afterLogout = await call("POST", "/auth/refresh", { body: { refreshToken: finalRefresh } });
  check(
    "refresh token is dead server-side after logout (401)",
    afterLogout.status === 401,
    afterLogout.json,
  );

  await section("google");
  const google = await call("POST", "/auth/google", { body: { idToken: "x".repeat(40) } });
  check(
    "google endpoint reports its feature flag state",
    google.status === 503 || google.status === 401,
    google.json,
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nSmoke test crashed:", error);
  process.exit(1);
});
