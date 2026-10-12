/**
 * End-to-end test of the 24 Sep 2026 feature set:
 *   domain-gated OTP sign-up, Student / Faculty registration, likes, upranks + feed ranking,
 *   feed filters, polls, MCQ quizzes, faculty announcements and their Activity notifications,
 *   and comment author -> profile data.
 *
 *   npm run smoke:features     (needs nothing running; afterwards: npm run db:clean-test)
 *
 * Starts its own API instance on :4200 with photo upload switched off, so registration can
 * complete without uploading to the real Cloudinary account. Every database-level rule is
 * also attacked with raw SQL as the privileged role, which bypasses RLS and the API.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { Client } from "pg";
import { createLegacyOutsider, departmentsFor, register, type Department } from "./smoke-kit";

const PORT = 4200;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const BASE = `http://localhost:${PORT}`;
const WS_URL = `ws://localhost:${PORT}${PREFIX}/realtime`;

const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
const FACULTY_DOMAIN = (process.env.SEED_FACULTY_DOMAINS ?? "faculty.srmist.edu.in").split(",")[0]!.trim();
const stamp = Date.now();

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

async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any; text: string }> {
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
  return { status: response.status, json, text };
}

interface Account {
  id: string;
  token: string;
  email: string;
  user: any;
}

function emailFor(label: string, domain: string) {
  return `smoke.student.feat${label}.${stamp}@${domain}`;
}

async function signUp(label: string, domain = STUDENT_DOMAIN): Promise<Account> {
  const email = emailFor(label, domain);
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", { body: { email, code: requested.json?.data?.devCode } });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  return { id: verified.json.data.user.id, token: verified.json.data.tokens.accessToken, email, user: verified.json.data.user };
}

/** Runs raw SQL as the privileged role and reports whether the database refused it. */
async function refused(db: Client, sql: string, params: unknown[] = []): Promise<boolean> {
  try {
    await db.query("BEGIN");
    await db.query(sql, params);
    return false;
  } catch {
    return true;
  } finally {
    await db.query("ROLLBACK");
  }
}

/** The control for refused(): the same kind of statement with legitimate values goes through. */
async function accepted(db: Client, sql: string, params: unknown[] = []): Promise<boolean> {
  return !(await refused(db, sql, params));
}

class Listener {
  readonly events: any[] = [];
  private socket: WebSocket;
  readonly ready: Promise<void>;

  constructor(token: string) {
    this.socket = new WebSocket(WS_URL);
    this.ready = new Promise((resolve, reject) => {
      this.socket.onopen = () => this.socket.send(JSON.stringify({ type: "auth", token }));
      this.socket.onmessage = (event) => {
        const data = JSON.parse(String(event.data));
        if (data.type === "ready") resolve();
        else this.events.push(data);
      };
      this.socket.onerror = () => reject(new Error("socket error"));
      setTimeout(() => reject(new Error("socket not ready in 10s")), 10_000);
    });
  }

  close() {
    this.socket.close();
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await sleep(100);
  }
  return predicate();
}

async function feed(token: string, query = ""): Promise<any[]> {
  const response = await call("GET", `/posts?limit=50${query}`, { token });
  return response.json?.data ?? [];
}

/** Walks a feed with a small page size and returns every id in order. */
async function walk(token: string, query: string, pageSize: number): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 40; page += 1) {
    const response = await call(
      "GET",
      `/posts?limit=${pageSize}${query}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      { token },
    );
    ids.push(...(response.json?.data ?? []).map((post: any) => post.id));
    cursor = response.json?.pagination?.nextCursor ?? null;
    if (!cursor) break;
  }
  return ids;
}

async function run(db: Client) {
  // =================================================================== auth + domains
  console.log("\nauth: email domain decides who may sign up, and as what");

  const gmail = await call("POST", "/auth/otp/request", { body: { email: `smoke.outsider.${stamp}@gmail.com` } });
  check("an unsupported domain is rejected (400)", gmail.status === 400, gmail.json);
  check(
    "the rejection names the accepted domains",
    gmail.json?.error?.details?.reason === "UNSUPPORTED_EMAIL_DOMAIN" &&
      String(gmail.json?.error?.message).includes(STUDENT_DOMAIN),
    gmail.json,
  );

  const spoof = await call("POST", "/auth/otp/request", { body: { email: `smoke.student.x${stamp}@evil.${STUDENT_DOMAIN}` } });
  check("a look-alike subdomain is rejected (400)", spoof.status === 400);

  const suffix = await call("POST", "/auth/otp/request", { body: { email: `smoke.student.y${stamp}@${STUDENT_DOMAIN}.evil.com` } });
  check("a domain that only starts with the university domain is rejected (400)", suffix.status === 400);

  const malformed = await call("POST", "/auth/otp/request", { body: { email: "not-an-email" } });
  check("a malformed address is rejected (400)", malformed.status === 400);

  const messy = `  ${emailFor("s1", STUDENT_DOMAIN).toUpperCase()}  `;
  const first = await call("POST", "/auth/otp/request", { body: { email: messy } });
  check("upper case + surrounding spaces are accepted", first.status === 200, first.json);
  check("the address is normalised to lower case", first.json?.data?.email === emailFor("s1", STUDENT_DOMAIN));
  check("a new address needs no name to get a code", first.json?.data?.isNewAccount === true);
  check("a new address signs up (purpose SIGNUP)", first.json?.data?.purpose === "SIGNUP");

  const s1Email = emailFor("s1", STUDENT_DOMAIN);
  const wrong = await call("POST", "/auth/otp/verify", { body: { email: s1Email, code: "000000" === first.json.data.devCode ? "111111" : "000000" } });
  check("a wrong code is refused with attempts left", wrong.status === 400 && /incorrect code/i.test(wrong.json?.error?.message), wrong.json);

  const resend = await call("POST", "/auth/otp/request", { body: { email: s1Email } });
  check("an immediate resend is held back by the cooldown (429)", resend.status === 429, resend.json);

  await db.query(`UPDATE otp_codes SET "expiresAt" = now() - interval '1 minute' WHERE email = $1 AND "consumedAt" IS NULL`, [s1Email]);
  const expired = await call("POST", "/auth/otp/verify", { body: { email: s1Email, code: first.json.data.devCode } });
  check("an expired code is refused and says so", expired.status === 400 && /expired/i.test(expired.json?.error?.message), expired.json);

  const again = await call("POST", "/auth/otp/request", { body: { email: s1Email } });
  check("after expiry a new code can be requested", again.status === 200, again.json);
  check("still signing up: the account never redeemed a code", again.json?.data?.purpose === "SIGNUP");
  const s1Verified = await call("POST", "/auth/otp/verify", { body: { email: s1Email, code: again.json?.data?.devCode } });
  check("the new code verifies", s1Verified.status === 200, s1Verified.json);
  const s1User = s1Verified.json?.data?.user;
  check("a student-domain account is STUDENT / VERIFIED_STUDENT", s1User?.role === "STUDENT" && s1User?.verificationStatus === "VERIFIED_STUDENT");
  check("registration is not complete yet", s1User?.profileComplete === false);
  const studentA: Account = { id: s1User.id, token: s1Verified.json.data.tokens.accessToken, email: s1Email, user: s1User };

  const partial = await call("POST", "/auth/otp/request", { body: { email: s1Email } });
  check("a verified but unregistered account logs in (purpose LOGIN)", partial.json?.data?.purpose === "LOGIN", partial.json);
  const partialVerify = await call("POST", "/auth/otp/verify", { body: { email: s1Email, code: partial.json?.data?.devCode } });
  check("...and is still sent to registration", partialVerify.json?.data?.user?.profileComplete === false);
  studentA.token = partialVerify.json?.data?.tokens?.accessToken ?? studentA.token;

  const facultyF = await signUp("f1", FACULTY_DOMAIN);
  check("a faculty-domain account is FACULTY / VERIFIED_FACULTY", facultyF.user.role === "FACULTY" && facultyF.user.verificationStatus === "VERIFIED_FACULTY");

  // ======================================================================== departments
  console.log("\nregistration data: departments and dependent branches");
  const departments: Department[] = await departmentsFor(call, studentA.user.university.id);
  check(
    "departments come in form order: Engineering, Science and Humanities, Law, Management",
    departments.map((d) => d.name).join("|") === "Engineering|Science and Humanities|Law|Management",
    departments.map((d) => d.name),
  );
  const engg = departments.find((d) => d.name === "Engineering")!;
  const law = departments.find((d) => d.name === "Law")!;
  check(
    "Engineering has the 8 branches in order",
    engg.branches.map((b) => b.name).join("|") ===
      "CSE CORE|CSE DSAI|CSE CS|CSE CEDA|CSE AIML|Mechanical|Electrical and Electronics|Biomedical",
    engg.branches.map((b) => b.name),
  );
  check("the other departments have no branches", departments.filter((d) => d !== engg).every((d) => d.branches.length === 0));
  const aiml = engg.branches.find((b) => b.name === "CSE AIML")!;

  // ================================================================ student registration
  console.log("\nstudent registration");
  // Date of birth is required for students since 6 Oct 2026.
  const studentBody = { role: "STUDENT", fullName: "Feature Student A", gender: "FEMALE", departmentId: engg.id, branchId: aiml.id, dateOfBirth: "2004-05-01" };
  const put = (account: Account, body: unknown) => call("PUT", "/users/me/profile", { token: account.token, body });

  const cases: [string, Record<string, unknown>, number][] = [
    ["faculty-only fields on a student profile", { namePrefix: "DR", designation: "DEAN" }, 400],
    ["Engineering without a branch", { branchId: null }, 400],
    ["a branch on a department that has none", { departmentId: law.id }, 400],
    ["a branch id that does not exist", { branchId: crypto.randomUUID() }, 400],
    ["no department", { departmentId: null, branchId: null }, 400],
    ["no gender", { gender: undefined }, 400],
    ["no date of birth", { dateOfBirth: undefined }, 400],
    ["a one-letter name", { fullName: "A" }, 400],
    ["claiming the Faculty role", { role: "FACULTY" }, 403],
  ];
  for (const [label, override, status] of cases) {
    const result = await put(studentA, { ...studentBody, ...override });
    check(`rejected: ${label} (${status})`, result.status === status, result.json);
  }

  const saved = await put(studentA, studentBody);
  check("a valid student registration saves", saved.status === 200, saved.json);
  const savedUser = saved.json?.data?.user;
  check("registration is complete", savedUser?.profileComplete === true);
  check("department and branch are stored", savedUser?.department?.id === engg.id && savedUser?.branch?.name === "CSE AIML");
  check("role stays STUDENT and there are no faculty fields", savedUser?.role === "STUDENT" && savedUser?.namePrefix === null && savedUser?.designation === null);

  const toLaw = await put(studentA, { ...studentBody, departmentId: law.id, branchId: null });
  check("changing department to one without branches clears the branch", toLaw.status === 200 && toLaw.json?.data?.user?.branch === null, toLaw.json);
  await put(studentA, studentBody);

  check(
    "control: DB accepts a prefix on a faculty row",
    await accepted(db, `UPDATE users SET "namePrefix" = 'DR' WHERE id = $1`, [facultyF.id]),
  );
  check(
    "DB refuses a prefix on a student row",
    await refused(db, `UPDATE users SET "namePrefix" = 'DR' WHERE id = $1`, [studentA.id]),
  );
  check(
    "DB refuses a branch outside the user's department",
    await refused(db, `UPDATE users SET "departmentId" = $2 WHERE id = $1`, [studentA.id, law.id]),
  );
  check(
    "DB refuses the faculty status on a student-role account",
    await refused(db, `UPDATE users SET "verificationStatus" = 'VERIFIED_FACULTY' WHERE id = $1`, [studentA.id]),
  );

  const returning = await call("POST", "/auth/otp/request", { body: { email: studentA.email } });
  const returningVerify = await call("POST", "/auth/otp/verify", { body: { email: studentA.email, code: returning.json?.data?.devCode } });
  check("a registered user signing in again goes straight in (profileComplete)", returningVerify.json?.data?.user?.profileComplete === true);
  studentA.token = returningVerify.json?.data?.tokens?.accessToken ?? studentA.token;

  // ================================================================ faculty registration
  console.log("\nfaculty registration");
  const facultyBody = {
    role: "FACULTY",
    fullName: "Feature Faculty",
    namePrefix: "PROF",
    departmentId: engg.id,
    designation: "HOD",
    gender: "MALE",
  };
  const facultyCases: [string, Record<string, unknown>, number][] = [
    ["no prefix", { namePrefix: null }, 400],
    ["an unknown prefix", { namePrefix: "SIR" }, 400],
    ["no designation", { designation: undefined }, 400],
    ["an unknown designation", { designation: "CHANCELLOR" }, 400],
    ["a branch on a faculty profile", { branchId: aiml.id }, 400],
    ["no department", { departmentId: null }, 400],
    ["claiming the Student role", { role: "STUDENT" }, 403],
  ];
  for (const [label, override, status] of facultyCases) {
    const result = await put(facultyF, { ...facultyBody, ...override });
    check(`rejected: ${label} (${status})`, result.status === status, result.json);
  }
  const facultySaved = await put(facultyF, facultyBody);
  check("a valid faculty registration saves", facultySaved.status === 200, facultySaved.json);
  const facultyUser = facultySaved.json?.data?.user;
  check(
    "prefix, designation and department are stored; no branch",
    facultyUser?.namePrefix === "PROF" && facultyUser?.designation === "HOD" && facultyUser?.department?.id === engg.id && facultyUser?.branch === null,
    facultyUser,
  );
  check("faculty registration is complete", facultyUser?.profileComplete === true);
  check(
    "DB refuses switching a faculty account to the student role",
    await refused(db, `UPDATE users SET role = 'STUDENT' WHERE id = $1`, [facultyF.id]),
  );
  check(
    "DB refuses switching a student account to the faculty role",
    await refused(db, `UPDATE users SET role = 'FACULTY' WHERE id = $1`, [studentA.id]),
  );

  // Cast for the rest of the suite.
  const studentB = await signUp("s2");
  await register(call, studentB, "Feature Student B", { departmentId: engg.id, branchId: engg.branches[0]!.id });
  const studentC = await signUp("s3");
  await register(call, studentC, "Feature Student C", { departmentId: law.id, branchId: null });
  const facultyLaw = await signUp("f2", FACULTY_DOMAIN);
  await register(call, facultyLaw, "Feature Law Faculty", { departmentId: law.id, namePrefix: "MS", designation: "DEAN" });
  const unregistered = await signUp("s4");
  const facultyNoDept = await signUp("f3", FACULTY_DOMAIN);
  const outsider = await createLegacyOutsider(db, `smoke.outsider.feat.${stamp}@gmail.com`, "Legacy Outsider");

  const search = await call("GET", `/users/search?q=${encodeURIComponent("New member")}&limit=50`, { token: studentB.token });
  const searchIds = (search.json?.data ?? []).map((u: any) => u.id);
  check("people search does not list unregistered accounts", !searchIds.includes(unregistered.id) && !searchIds.includes(facultyNoDept.id), search.json);
  const byName = await call("GET", `/users/search?q=${encodeURIComponent("Feature Student A")}`, { token: studentB.token });
  check("registered members are searchable by name", (byName.json?.data ?? []).some((u: any) => u.id === studentA.id));

  // ================================================================================ likes
  console.log("\nlikes");
  const p1 = await call("POST", "/posts", { token: studentA.token, body: { content: `Feature post one ${stamp}`, category: "GENERAL" } });
  check("a post without a type is a normal POST (201)", p1.status === 201 && p1.json?.data?.type === "POST", p1.json);
  const p1Id = p1.json?.data?.id as string;
  check("a new post starts unliked with no upranks", p1.json?.data?.viewer?.liked === false && p1.json?.data?.uprankCount === 0);

  const like1 = await call("PUT", `/posts/${p1Id}/like`, { token: studentB.token });
  check("B likes the post", like1.status === 200 && like1.json?.data?.liked === true && like1.json?.data?.likeCount === 1, like1.json);
  const like2 = await call("PUT", `/posts/${p1Id}/like`, { token: studentB.token });
  check("liking again is idempotent (count stays 1)", like2.json?.data?.likeCount === 1);

  const burst = await Promise.all(Array.from({ length: 6 }, () => call("PUT", `/posts/${p1Id}/like`, { token: studentC.token })));
  check("6 concurrent likes from C all succeed", burst.every((r) => r.status === 200));
  const afterBurst = await call("GET", `/posts/${p1Id}`, { token: studentA.token });
  check("...and count exactly once (likeCount 2)", afterBurst.json?.data?.likeCount === 2, afterBurst.json?.data?.likeCount);

  const flip = await Promise.all([
    call("DELETE", `/posts/${p1Id}/like`, { token: studentB.token }),
    call("PUT", `/posts/${p1Id}/like`, { token: studentB.token }),
    call("DELETE", `/posts/${p1Id}/like`, { token: studentB.token }),
  ]);
  check("rapid like/unlike requests all succeed", flip.every((r) => r.status === 200));
  const likeRows = await db.query(`SELECT count(*)::int AS n FROM post_likes WHERE "postId" = $1`, [p1Id]);
  const likeCountRow = await db.query(`SELECT "likeCount" FROM posts WHERE id = $1`, [p1Id]);
  check(
    "after the race, likeCount equals the number of like rows",
    likeRows.rows[0].n === likeCountRow.rows[0].likeCount,
    { rows: likeRows.rows[0].n, count: likeCountRow.rows[0].likeCount },
  );
  await call("PUT", `/posts/${p1Id}/like`, { token: studentB.token });

  const feedB = await feed(studentB.token);
  const feedA = await feed(studentA.token);
  check("B's feed shows B's like on the post", feedB.find((p) => p.id === p1Id)?.viewer?.liked === true);
  check("A's feed shows A has not liked it", feedA.find((p) => p.id === p1Id)?.viewer?.liked === false);

  const unlike = await call("DELETE", `/posts/${p1Id}/like`, { token: studentB.token });
  check("B unlikes (count 1)", unlike.json?.data?.liked === false && unlike.json?.data?.likeCount === 1, unlike.json);
  const unlike2 = await call("DELETE", `/posts/${p1Id}/like`, { token: studentB.token });
  check("unliking again is idempotent (count stays 1)", unlike2.json?.data?.likeCount === 1);
  check(
    "control: DB accepts a first like row",
    await accepted(db, `INSERT INTO post_likes ("postId", "userId") VALUES ($1, $2)`, [p1Id, facultyF.id]),
  );
  check(
    "DB refuses a duplicate like row",
    await refused(db, `INSERT INTO post_likes ("postId", "userId") VALUES ($1, $2)`, [p1Id, studentC.id]),
  );
  const ghostLike = await call("PUT", `/posts/${crypto.randomUUID()}/like`, { token: studentB.token });
  check("liking a post that does not exist is 404", ghostLike.status === 404);
  const outsiderLike = await call("PUT", `/posts/${p1Id}/like`, { token: outsider.token });
  check("an unverified legacy account cannot like (403)", outsiderLike.status === 403, outsiderLike.json);

  // ============================================================== upranks + ranking
  console.log("\nupranks and ranking");
  const older = await call("POST", "/posts", { token: studentA.token, body: { content: `Older post ${stamp}` } });
  await sleep(1100);
  const newer = await call("POST", "/posts", { token: studentA.token, body: { content: `Newer post ${stamp}` } });
  const olderId = older.json?.data?.id as string;
  const newerId = newer.json?.data?.id as string;

  const indexIn = (ids: string[], id: string) => ids.indexOf(id);
  let ranked = (await feed(studentB.token)).map((p) => p.id);
  check("without upranks the newer post ranks first", indexIn(ranked, newerId) < indexIn(ranked, olderId), { ranked });

  const self = await call("PUT", `/posts/${olderId}/uprank`, { token: studentA.token });
  check("you cannot uprank your own post (403)", self.status === 403, self.json);
  check(
    "control: DB accepts someone else's uprank row",
    await accepted(db, `INSERT INTO post_upranks ("postId", "userId") VALUES ($1, $2)`, [olderId, facultyF.id]),
  );
  check(
    "DB refuses a self-uprank row",
    await refused(db, `INSERT INTO post_upranks ("postId", "userId") VALUES ($1, $2)`, [olderId, studentA.id]),
  );

  const up = await call("PUT", `/posts/${olderId}/uprank`, { token: studentB.token });
  check("B upranks the older post", up.status === 200 && up.json?.data?.upranked === true && up.json?.data?.uprankCount === 1, up.json);
  const upAgain = await call("PUT", `/posts/${olderId}/uprank`, { token: studentB.token });
  check("upranking again is idempotent", upAgain.json?.data?.uprankCount === 1);
  const upBurst = await Promise.all(Array.from({ length: 4 }, () => call("PUT", `/posts/${olderId}/uprank`, { token: studentC.token })));
  check("4 concurrent upranks from C count once (uprankCount 2)", upBurst.every((r) => r.status === 200) && (await call("GET", `/posts/${olderId}`, { token: studentB.token })).json?.data?.uprankCount === 2);

  ranked = (await feed(studentB.token)).map((p) => p.id);
  check("the upranked older post now ranks above the newer one", indexIn(ranked, olderId) < indexIn(ranked, newerId), { ranked });
  const latest = (await feed(studentB.token, "&sort=latest")).map((p) => p.id);
  check("sort=latest still lists the newer post first", indexIn(latest, newerId) < indexIn(latest, olderId));
  check("B's feed shows B's uprank", (await feed(studentB.token)).find((p) => p.id === olderId)?.viewer?.upranked === true);

  const rankRow = await db.query(
    `SELECT "rankedAt" = post_rank_time("createdAt", "uprankCount") AS consistent, "rankedAt" > "createdAt" AS lifted FROM posts WHERE id = $1`,
    [olderId],
  );
  check("rankedAt is exactly post_rank_time(createdAt, uprankCount) and above createdAt", rankRow.rows[0]?.consistent === true && rankRow.rows[0]?.lifted === true);

  const pageWalk = await walk(studentB.token, "", 2);
  const oneShot = (await feed(studentB.token)).map((p) => p.id);
  check(
    "paging the ranked feed 2 at a time gives the same posts in the same order, no duplicates",
    pageWalk.join() === oneShot.join() && new Set(pageWalk).size === pageWalk.length,
    { pageWalk: pageWalk.length, oneShot: oneShot.length },
  );

  await call("DELETE", `/posts/${olderId}/uprank`, { token: studentB.token });
  const down = await call("DELETE", `/posts/${olderId}/uprank`, { token: studentC.token });
  check("removing both upranks brings the count back to 0", down.json?.data?.uprankCount === 0 && down.json?.data?.upranked === false, down.json);
  ranked = (await feed(studentB.token)).map((p) => p.id);
  check("...and the newer post ranks first again", indexIn(ranked, newerId) < indexIn(ranked, olderId));

  // ============================================================================== polls
  console.log("\npolls");
  const pollBase = { type: "POLL", content: `Best language? ${stamp}`, category: "GENERAL" };
  const pollInvalid: [string, Record<string, unknown>][] = [
    ["only one option", { options: ["Only"] }],
    ["duplicate options (case-insensitive)", { options: ["Go", "go", "Rust"] }],
    ["an empty option", { options: ["Go", "   "] }],
  ];
  for (const [label, override] of pollInvalid) {
    const result = await call("POST", "/posts", { token: studentA.token, body: { ...pollBase, ...override } });
    check(`poll rejected: ${label} (400)`, result.status === 400, result.json);
  }
  const poll = await call("POST", "/posts", { token: studentA.token, body: { ...pollBase, options: ["Go", "Rust", "TypeScript"] } });
  check("a poll with 3 options is created", poll.status === 201 && poll.json?.data?.poll?.options?.length === 3, poll.json);
  const pollId = poll.json?.data?.id as string;
  const pollOptions = poll.json?.data?.poll?.options ?? [];
  check("the author sees the (empty) results straight away", poll.json?.data?.poll?.resultsVisible === true);

  const beforeVote = (await call("GET", `/posts/${pollId}`, { token: studentB.token })).json?.data?.poll;
  check(
    "before voting, B sees no per-option counts and no vote",
    beforeVote?.resultsVisible === false && beforeVote?.options?.every((o: any) => o.voteCount === null) && beforeVote?.myVoteOptionId === null,
    beforeVote,
  );

  const vote = await call("POST", `/posts/${pollId}/vote`, { token: studentB.token, body: { optionId: pollOptions[1].id } });
  check("B votes", vote.status === 200, vote.json);
  const afterVote = vote.json?.data?.poll;
  check(
    "after voting, B sees the results and their own choice",
    afterVote?.resultsVisible === true && afterVote?.myVoteOptionId === pollOptions[1].id && afterVote?.options?.[1]?.voteCount === 1 && afterVote?.totalVotes === 1,
    afterVote,
  );
  const revote = await call("POST", `/posts/${pollId}/vote`, { token: studentB.token, body: { optionId: pollOptions[0].id } });
  check("a second vote is refused (409)", revote.status === 409, revote.json);

  const voteRace = await Promise.all(
    [0, 1, 2].map((i) => call("POST", `/posts/${pollId}/vote`, { token: studentC.token, body: { optionId: pollOptions[i].id } })),
  );
  check(
    "3 concurrent votes by C: exactly one counts",
    voteRace.filter((r) => r.status === 200).length === 1 && voteRace.filter((r) => r.status === 409).length === 2,
    voteRace.map((r) => r.status),
  );
  const totals = (await call("GET", `/posts/${pollId}`, { token: studentB.token })).json?.data?.poll;
  check("the poll now has exactly 2 votes", totals?.totalVotes === 2, totals);

  const otherPoll = await call("POST", "/posts", { token: studentB.token, body: { ...pollBase, options: ["Yes", "No"] } });
  const foreignOption = otherPoll.json?.data?.poll?.options?.[0]?.id;
  const crossVote = await call("POST", `/posts/${pollId}/vote`, { token: facultyF.token, body: { optionId: foreignOption } });
  check("voting with another poll's option is refused (400)", crossVote.status === 400, crossVote.json);
  const voteOnPost = await call("POST", `/posts/${p1Id}/vote`, { token: facultyF.token, body: { optionId: pollOptions[0].id } });
  check("voting on a normal post is refused (400)", voteOnPost.status === 400);
  const outsiderVote = await call("POST", `/posts/${pollId}/vote`, { token: outsider.token, body: { optionId: pollOptions[0].id } });
  check("an unverified legacy account cannot vote (403)", outsiderVote.status === 403);
  check(
    "control: DB accepts a first vote row",
    await accepted(db, `INSERT INTO poll_votes ("postId", "userId", "optionId") VALUES ($1, $2, $3)`, [pollId, facultyLaw.id, pollOptions[0].id]),
  );
  check(
    "DB refuses a second vote row for the same user",
    await refused(db, `INSERT INTO poll_votes ("postId", "userId", "optionId") VALUES ($1, $2, $3)`, [pollId, studentB.id, pollOptions[0].id]),
  );
  check(
    "DB refuses a vote pointing at another poll's option",
    await refused(db, `INSERT INTO poll_votes ("postId", "userId", "optionId") VALUES ($1, $2, $3)`, [pollId, facultyF.id, foreignOption]),
  );
  check(
    "DB refuses changing a vote",
    await refused(db, `UPDATE poll_votes SET "optionId" = $3 WHERE "postId" = $1 AND "userId" = $2`, [pollId, studentB.id, pollOptions[0].id]),
  );

  // ============================================================================ quizzes
  console.log("\nMCQ quizzes");
  const quizBase = { type: "QUIZ", content: `2 + 2 = ? ${stamp}`, options: ["3", "4", "5"] };
  const badKey = await call("POST", "/posts", { token: studentA.token, body: { ...quizBase, correctOptionIndex: 3 } });
  check("a quiz whose correct option does not exist is refused (400)", badKey.status === 400, badKey.json);
  const quiz = await call("POST", "/posts", { token: studentA.token, body: { ...quizBase, correctOptionIndex: 1 } });
  check("a quiz is created", quiz.status === 201 && quiz.json?.data?.type === "QUIZ", quiz.json);
  const quizId = quiz.json?.data?.id as string;
  const quizOptions = quiz.json?.data?.quiz?.options ?? [];
  check("the author sees the correct answer", quiz.json?.data?.quiz?.correctOptionId === quizOptions[1]?.id);

  const unseen = await call("GET", `/posts/${quizId}`, { token: studentB.token });
  check(
    "before answering, the post carries no correct answer and no counts",
    unseen.json?.data?.quiz?.correctOptionId === null && unseen.json?.data?.quiz?.options?.every((o: any) => o.voteCount === null),
    unseen.json?.data?.quiz,
  );
  check("...and nothing in the response marks an option correct", !/isCorrect|correctOptionIndex/.test(unseen.text));
  const unseenInFeed = (await feed(studentB.token, "&type=QUIZ")).find((p) => p.id === quizId);
  check("the feed hides the answer too", unseenInFeed?.quiz?.correctOptionId === null);

  const answerWrong = await call("POST", `/posts/${quizId}/answer`, { token: studentB.token, body: { optionId: quizOptions[0].id } });
  check("B answers (wrongly)", answerWrong.status === 200, answerWrong.json);
  check(
    "B is told it was wrong, and which option is correct",
    answerWrong.json?.data?.quiz?.myAnswer?.isCorrect === false && answerWrong.json?.data?.quiz?.correctOptionId === quizOptions[1].id,
    answerWrong.json?.data?.quiz,
  );
  const answerAgain = await call("POST", `/posts/${quizId}/answer`, { token: studentB.token, body: { optionId: quizOptions[1].id } });
  check("a second attempt is refused (409)", answerAgain.status === 409, answerAgain.json);
  const answerRight = await call("POST", `/posts/${quizId}/answer`, { token: studentC.token, body: { optionId: quizOptions[1].id } });
  check("C answers correctly and is told so", answerRight.json?.data?.quiz?.myAnswer?.isCorrect === true, answerRight.json);
  check("results show the split: 1 on each answered option", answerRight.json?.data?.quiz?.options?.[0]?.voteCount === 1 && answerRight.json?.data?.quiz?.totalAnswers === 2);
  const ownQuiz = await call("POST", `/posts/${quizId}/answer`, { token: studentA.token, body: { optionId: quizOptions[1].id } });
  check("the author cannot answer their own quiz (403)", ownQuiz.status === 403);

  await db.query(
    `INSERT INTO quiz_attempts ("postId", "userId", "optionId", "isCorrect") VALUES ($1, $2, $3, true)`,
    [quizId, facultyLaw.id, quizOptions[2].id],
  );
  const forged = await db.query(`SELECT "isCorrect" FROM quiz_attempts WHERE "postId" = $1 AND "userId" = $2`, [quizId, facultyLaw.id]);
  check("DB overwrites a forged isCorrect=true on a wrong answer", forged.rows[0]?.isCorrect === false, forged.rows);
  check(
    "DB refuses moving the answer key once the quiz has answers",
    await refused(db, `UPDATE quiz_keys SET "correctOptionId" = $2 WHERE "postId" = $1`, [quizId, quizOptions[0].id]),
  );
  check(
    "DB refuses the author answering their own quiz",
    await refused(db, `INSERT INTO quiz_attempts ("postId", "userId", "optionId") VALUES ($1, $2, $3)`, [quizId, studentA.id, quizOptions[1].id]),
  );

  // ============================================================================ filters
  console.log("\nfeed filters");
  const onlyPolls = await feed(studentB.token, "&type=POLL");
  check("type=POLL returns only polls (and includes ours)", onlyPolls.length > 0 && onlyPolls.every((p) => p.type === "POLL") && onlyPolls.some((p) => p.id === pollId));
  const onlyQuizzes = await feed(studentB.token, "&type=QUIZ");
  check("type=QUIZ returns only quizzes", onlyQuizzes.length > 0 && onlyQuizzes.every((p) => p.type === "QUIZ"));
  const onlyPosts = await feed(studentB.token, "&type=POST");
  check("type=POST returns only normal posts", onlyPosts.length > 0 && onlyPosts.every((p) => p.type === "POST"));
  const pollsGeneral = await feed(studentB.token, "&type=POLL&category=GENERAL");
  check("type and category combine", pollsGeneral.every((p) => p.type === "POLL" && p.category === "GENERAL"));
  const pollWalk = await walk(studentB.token, "&type=POLL", 1);
  check(
    "a filtered feed pages correctly one post at a time",
    pollWalk.join() === onlyPolls.map((p) => p.id).join(),
    { walk: pollWalk.length, all: onlyPolls.length },
  );
  const badType = await call("GET", "/posts?type=STORY", { token: studentB.token });
  check("an unknown type is rejected (400)", badType.status === 400);
  const types = await call("GET", "/meta/post-types");
  check("post types are published for the filter", JSON.stringify(types.json?.data) === JSON.stringify(["POST", "POLL", "QUIZ", "ANNOUNCEMENT"]));

  // ====================================================================== announcements
  console.log("\nfaculty announcements and Activity notifications");
  const listenB = new Listener(studentB.token);
  const listenC = new Listener(studentC.token);
  await Promise.all([listenB.ready, listenC.ready]);

  const studentAnnouncement = await call("POST", "/posts", {
    token: studentA.token,
    body: { type: "ANNOUNCEMENT", content: "Not allowed", audience: "ALL" },
  });
  check("a student cannot post an announcement (403)", studentAnnouncement.status === 403, studentAnnouncement.json);
  const outsiderAnnouncement = await call("POST", "/posts", {
    token: outsider.token,
    body: { type: "ANNOUNCEMENT", content: "Not allowed", audience: "ALL" },
  });
  check("an unverified account cannot either (403)", outsiderAnnouncement.status === 403);
  check(
    "control: DB accepts the same announcement row by verified faculty",
    await accepted(
      db,
      `INSERT INTO posts (id, "authorId", "universityId", type, content, audience, "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'ANNOUNCEMENT', 'x', 'ALL', now())`,
      [facultyF.id, facultyF.user.university.id],
    ),
  );
  check(
    "DB refuses an announcement row by a student",
    await refused(
      db,
      `INSERT INTO posts (id, "authorId", "universityId", type, content, audience, "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'ANNOUNCEMENT', 'x', 'ALL', now())`,
      [studentA.id, studentA.user.university.id],
    ),
  );
  const missingAudience = await call("POST", "/posts", { token: facultyF.token, body: { type: "ANNOUNCEMENT", content: "x" } });
  check("an announcement needs an audience (400)", missingAudience.status === 400);
  const noDept = await call("POST", "/posts", {
    token: facultyNoDept.token,
    body: { type: "ANNOUNCEMENT", content: "Dept notice", audience: "DEPARTMENT" },
  });
  check("faculty without a department cannot target department students (400)", noDept.status === 400, noDept.json);

  const deptAnnouncement = await call("POST", "/posts", {
    token: facultyF.token,
    body: {
      type: "ANNOUNCEMENT",
      title: "Lab schedule",
      content: `Engineering lab moves to Friday ${stamp}`,
      audience: "DEPARTMENT",
      // Smuggled: the server must ignore these and use the author's own department.
      audienceDepartmentId: law.id,
      departmentId: law.id,
    },
  });
  check("faculty posts a department announcement (201)", deptAnnouncement.status === 201, deptAnnouncement.json);
  const deptId = deptAnnouncement.json?.data?.id as string;
  check(
    "it targets the author's own department, whatever the body said",
    deptAnnouncement.json?.data?.audience === "DEPARTMENT" && deptAnnouncement.json?.data?.audienceDepartment?.id === engg.id,
    deptAnnouncement.json?.data,
  );
  check(
    "control: DB accepts re-saving its own department",
    await accepted(db, `UPDATE posts SET "audienceDepartmentId" = $2 WHERE id = $1`, [deptId, engg.id]),
  );
  check(
    "DB refuses retargeting it at another department",
    await refused(db, `UPDATE posts SET "audienceDepartmentId" = $2 WHERE id = $1`, [deptId, law.id]),
  );

  const recipientsOf = async (postId: string) =>
    (await db.query<{ recipientId: string }>(`SELECT "recipientId" FROM notifications WHERE "postId" = $1`, [postId])).rows.map((r) => r.recipientId);
  const deptRecipients = await recipientsOf(deptId);
  check("Engineering students A and B are notified", deptRecipients.includes(studentA.id) && deptRecipients.includes(studentB.id));
  check("the Law student is not notified", !deptRecipients.includes(studentC.id));
  check("faculty (author and others) are not notified of a department-students announcement", !deptRecipients.includes(facultyF.id) && !deptRecipients.includes(facultyLaw.id));
  check("students with no department are not notified", !deptRecipients.includes(unregistered.id));
  const everyDeptRecipientIsEnggStudent = await db.query(
    `SELECT bool_and(u.role = 'STUDENT' AND u."departmentId" = $2) AS ok FROM notifications n JOIN users u ON u.id = n."recipientId" WHERE n."postId" = $1`,
    [deptId, engg.id],
  );
  check("every recipient is an Engineering student", everyDeptRecipientIsEnggStudent.rows[0]?.ok === true);

  check("B's socket hears about it", await waitFor(() => listenB.events.some((e) => e.type === "notification.created" && e.postId === deptId), 5000), listenB.events);
  await sleep(300);
  check("C's socket does not", !listenC.events.some((e) => e.type === "notification.created" && e.postId === deptId), listenC.events);

  const cSees = await call("GET", `/posts/${deptId}`, { token: studentC.token });
  check("a Law student cannot open the Engineering announcement (404)", cSees.status === 404);
  check("...and it is not in their feed", !(await feed(studentC.token)).some((p) => p.id === deptId));
  const cComment = await call("POST", `/posts/${deptId}/comments`, { token: studentC.token, body: { content: "hi" } });
  check("...nor can they comment on it (404)", cComment.status === 404);
  check("an Engineering student sees it in the Announcements filter", (await feed(studentA.token, "&type=ANNOUNCEMENT")).some((p) => p.id === deptId));

  const allAnnouncement = await call("POST", "/posts", {
    token: facultyF.token,
    body: { type: "ANNOUNCEMENT", content: `Campus closed on Monday ${stamp}`, audience: "ALL" },
  });
  check("faculty posts an announcement to everyone (201)", allAnnouncement.status === 201, allAnnouncement.json);
  const allId = allAnnouncement.json?.data?.id as string;
  const allRecipients = await recipientsOf(allId);
  check(
    "students of every department and other faculty are notified",
    [studentA.id, studentB.id, studentC.id, facultyLaw.id].every((id) => allRecipients.includes(id)),
  );
  check("the author is not notified of their own announcement", !allRecipients.includes(facultyF.id));
  check("the unverified legacy account is not notified", !allRecipients.includes(outsider.id));
  check("nobody is notified twice", new Set(allRecipients).size === allRecipients.length);
  check("C sees the all-audience announcement", (await call("GET", `/posts/${allId}`, { token: studentC.token })).status === 200);
  check(
    "control: DB accepts a notification for someone not yet notified",
    await accepted(
      db,
      `INSERT INTO notifications (id, "recipientId", "actorId", type, "postId") VALUES (gen_random_uuid(), $1, $2, 'ANNOUNCEMENT', $3)`,
      [outsider.id, facultyF.id, allId],
    ),
  );
  check(
    "DB refuses a duplicate notification",
    await refused(
      db,
      `INSERT INTO notifications (id, "recipientId", "actorId", type, "postId") VALUES (gen_random_uuid(), $1, $2, 'ANNOUNCEMENT', $3)`,
      [studentA.id, facultyF.id, allId],
    ),
  );

  const activityA = await call("GET", "/notifications", { token: studentA.token });
  const rows = activityA.json?.data ?? [];
  const deptRow = rows.find((n: any) => n.post?.id === deptId);
  check("A's Activity lists both announcements, newest first", rows[0]?.post?.id === allId && Boolean(deptRow), rows.map((n: any) => n.post?.id));
  check(
    "a notification names the faculty (with prefix), the post, the audience and the time",
    deptRow?.actor?.id === facultyF.id &&
      deptRow?.actor?.namePrefix === "PROF" &&
      deptRow?.post?.audience === "DEPARTMENT" &&
      deptRow?.post?.audienceDepartment?.name === "Engineering" &&
      deptRow?.post?.title === "Lab schedule" &&
      typeof deptRow?.createdAt === "string" &&
      deptRow?.readAt === null,
    deptRow,
  );
  const unread = await call("GET", "/notifications/unread-count", { token: studentA.token });
  check("A has 2 unread", unread.json?.data?.count === 2, unread.json);
  await call("POST", "/notifications/read", { token: studentA.token });
  const unreadAfter = await call("GET", "/notifications/unread-count", { token: studentA.token });
  check("marking read clears the count", unreadAfter.json?.data?.count === 0);
  const unreadB = await call("GET", "/notifications/unread-count", { token: studentB.token });
  check("...only for the caller (B still has 2)", unreadB.json?.data?.count === 2, unreadB.json);
  const activityC = await call("GET", "/notifications", { token: studentC.token });
  check("C's Activity has only the all-audience announcement", (activityC.json?.data ?? []).map((n: any) => n.post.id).join() === allId);

  await call("DELETE", `/posts/${deptId}`, { token: facultyF.token });
  const afterDelete = await call("GET", "/notifications", { token: studentB.token });
  check("a deleted announcement drops out of Activity", !(afterDelete.json?.data ?? []).some((n: any) => n.post.id === deptId));
  listenB.close();
  listenC.close();

  // ===================================================================== comments -> profile
  console.log("\ncomments link to their author's profile");
  const comment = await call("POST", `/posts/${p1Id}/comments`, { token: studentB.token, body: { content: "Nice one" } });
  const facultyComment = await call("POST", `/posts/${p1Id}/comments`, { token: facultyF.token, body: { content: "Agreed" } });
  check("comments are created", comment.status === 201 && facultyComment.status === 201);
  const comments = (await call("GET", `/posts/${p1Id}/comments`, { token: studentA.token })).json?.data ?? [];
  const bComment = comments.find((c: any) => c.id === comment.json?.data?.id);
  const fComment = comments.find((c: any) => c.id === facultyComment.json?.data?.id);
  check("each comment carries its author's id", bComment?.author?.id === studentB.id && fComment?.author?.id === facultyF.id);
  check("a faculty comment carries role and prefix", fComment?.author?.role === "FACULTY" && fComment?.author?.namePrefix === "PROF");
  const profileB = await call("GET", `/users/${bComment?.author?.id}`, { token: studentA.token });
  check(
    "that id opens the commenter's profile, not the viewer's",
    profileB.status === 200 && profileB.json?.data?.user?.id === studentB.id && profileB.json?.data?.relationship?.status !== "self",
    profileB.json,
  );
  check("the profile shows department and branch", profileB.json?.data?.user?.department?.id === engg.id && profileB.json?.data?.user?.branch?.name === "CSE CORE");
  const profileF = await call("GET", `/users/${facultyF.id}`, { token: studentA.token });
  check("a faculty profile shows prefix and designation", profileF.json?.data?.user?.namePrefix === "PROF" && profileF.json?.data?.user?.designation === "HOD");
  check("public profiles never expose email, gender or date of birth", !/"email"|"gender"|"dateOfBirth"/.test(profileB.text));
  const gone = await call("GET", `/users/${crypto.randomUUID()}`, { token: studentA.token });
  check("an unknown profile is 404 (the app shows an error state)", gone.status === 404);
}

async function main() {
  console.log(`Feature smoke test (API on :${PORT}, photo upload off)`);

  const api: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  api.stdout?.on("data", (chunk) => (log += chunk));
  api.stderr?.on("data", (chunk) => (log += chunk));

  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();

  try {
    const up = await waitFor(() => /listening|Server started/.test(log), 30_000);
    if (!up) throw new Error(`API instance did not start:\n${log}`);
    const config = await call("GET", "/auth/config");
    if (config.json?.data?.photoUploadsEnabled !== false) throw new Error("photo upload should be off on the test instance");
    await run(db);
  } finally {
    api.kill();
    await db.end();
  }

  if (/Unhandled error|INTERNAL_ERROR/.test(log)) {
    failed += 1;
    console.error("  FAIL  the API logged an internal error during the run:\n" + log.split("\n").filter((l) => /error/i.test(l)).slice(0, 10).join("\n"));
  } else {
    passed += 1;
    console.log("  PASS  no internal errors in the API log");
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  console.log("Run `npm run db:clean-test` to remove the accounts and posts this created.");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nFeature smoke test crashed:", error);
  process.exit(1);
});
