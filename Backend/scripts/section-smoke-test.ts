/**
 * End-to-end test of the UniLife / UniLearn split (29 Sep 2026):
 *   sections and the legacy-client contract, the backfill, section / image rules, photo posts
 *   (server-side checks; no real upload), meetups ("I'm in"), anonymous confessions and their
 *   comment aliases, teammate / hackathon join requests, and the UniLearn department filter.
 *
 *   npm run smoke:sections     (needs nothing running; afterwards: npm run db:clean-test)
 *
 * Starts its own API instance on :4300 with photo upload switched off (registration needs no
 * photo; the photo-post pipeline is covered by the ticket/confirm rules and raw SQL). Every
 * database rule is also attacked with raw SQL as the privileged role, with a positive control.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { Client } from "pg";
import { departmentsFor, register } from "./smoke-kit";

const PORT = 4300;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const BASE = `http://localhost:${PORT}`;
const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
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

/**
 * The shared per-IP write limiter (20 posts or comments a minute) is real behaviour, and this
 * suite writes far more than that from one IP: wait the window out instead of failing.
 * Only "too quickly" answers are retried - the confession limit (per day) is asserted as-is.
 */
async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any; text: string }> {
  for (let attempt = 0; ; attempt += 1) {
    const result = await callOnce(method, path, options);
    const throttled = result.status === 429 && /too quickly/i.test(result.json?.error?.message ?? "");
    if (!throttled || attempt >= 20) return result;
    await sleep(4000);
  }
}

async function callOnce(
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await sleep(100);
  }
  return predicate();
}

interface Account {
  id: string;
  token: string;
  user: any;
}

async function member(label: string, departmentShortName?: string): Promise<Account> {
  const email = `smoke.student.sect${label}.${stamp}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", { body: { email, code: requested.json?.data?.devCode } });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  const account = { id: verified.json.data.user.id, token: verified.json.data.tokens.accessToken, user: verified.json.data.user };
  let overrides: Record<string, unknown> = {};
  if (departmentShortName) {
    const departments = await departmentsFor(call, account.user.university.id);
    const department = departments.find((item) => item.shortName === departmentShortName);
    if (!department) throw new Error(`no department ${departmentShortName}`);
    overrides = { departmentId: department.id, branchId: department.branches[0]?.id ?? null };
  }
  account.user = await register(call, account, `Sect ${label} ${stamp}`, overrides);
  return account;
}

async function feed(token: string, query: string): Promise<any[]> {
  const response = await call("GET", `/posts?limit=50${query}`, { token });
  return response.json?.data ?? [];
}

async function createPost(token: string, body: Record<string, unknown>) {
  return call("POST", "/posts", { token, body });
}

/** Expect raw SQL to be refused; `control` is the same statement with legitimate values. */
async function refused(db: Client, label: string, sql: string, params: unknown[] = []) {
  try {
    await db.query("BEGIN");
    await db.query(sql, params);
    check(label, false, "statement succeeded");
  } catch {
    check(label, true);
  } finally {
    await db.query("ROLLBACK");
  }
}

async function accepted(db: Client, label: string, sql: string, params: unknown[] = []) {
  try {
    await db.query("BEGIN");
    await db.query(sql, params);
    check(label, true);
  } catch (error) {
    check(label, false, (error as Error).message);
  } finally {
    await db.query("ROLLBACK");
  }
}

async function run(db: Client) {
  const a = await member("a"); // Engineering
  const b = await member("b"); // Engineering
  const c = await member("c", "LAW");
  const d = await member("d"); // Engineering

  // ========================================================================== legacy contract
  console.log("\nclients from before sections");
  const legacyTypes = await call("GET", "/meta/post-types");
  check(
    "/meta/post-types without a section is exactly the four original types",
    JSON.stringify(legacyTypes.json?.data) === JSON.stringify(["POST", "POLL", "QUIZ", "ANNOUNCEMENT"]),
    legacyTypes.json,
  );
  const lifeTypes = await call("GET", "/meta/post-types?section=UNILIFE");
  check("UniLife offers post, photo, meetup, confession, announcement", JSON.stringify(lifeTypes.json?.data) === JSON.stringify(["POST", "ANNOUNCEMENT", "IMAGE", "MEETUP", "CONFESSION"]), lifeTypes.json);
  const learnTypes = await call("GET", "/meta/post-types?section=UNILEARN");
  check("UniLearn offers post, poll, quiz, team, hackathon", JSON.stringify(learnTypes.json?.data) === JSON.stringify(["POST", "POLL", "QUIZ", "TEAM", "HACKATHON"]), learnTypes.json);

  const oldBody = await createPost(a.token, { category: "GENERAL", content: `legacy body ${stamp}` });
  check("a body without type or section still creates a post (201)", oldBody.status === 201, oldBody.json);
  check("...and it lands in UniLife", oldBody.json?.data?.section === "UNILIFE");
  check("...with the original fields intact", oldBody.json?.data?.author?.id === a.id && oldBody.json?.data?.type === "POST");

  const oldPoll = await createPost(a.token, { type: "POLL", category: "DSA", content: `legacy poll ${stamp}`, options: ["x", "y"] });
  check("a poll without a section is created (201) and lands in UniLearn", oldPoll.status === 201 && oldPoll.json?.data?.section === "UNILEARN", oldPoll.json);

  // ================================================================================ backfill
  console.log("\nbackfill of existing posts");
  const unsectioned = await db.query(
    `SELECT count(*)::int n FROM posts WHERE (type IN ('POLL','QUIZ') AND section <> 'UNILEARN') OR (type NOT IN ('POLL','QUIZ','TEAM','HACKATHON') AND section <> 'UNILIFE')`,
  );
  check("every poll / quiz is UniLearn and every other legacy type UniLife", unsectioned.rows[0].n === 0, unsectioned.rows[0]);
  const learnWithoutDept = await db.query(
    `SELECT count(*)::int n FROM posts p JOIN users u ON u.id = p."authorId" WHERE p.section = 'UNILEARN' AND p."departmentId" IS DISTINCT FROM u."departmentId" AND u."departmentId" IS NOT NULL AND p."createdAt" < '2026-09-29'`,
  );
  check("backfilled UniLearn posts carry their author's department", learnWithoutDept.rows[0].n === 0, learnWithoutDept.rows[0]);
  const lifeWithDept = await db.query(`SELECT count(*)::int n FROM posts WHERE section = 'UNILIFE' AND "departmentId" IS NOT NULL`);
  check("no UniLife post carries a department", lifeWithDept.rows[0].n === 0);

  // ======================================================================= section rules
  console.log("\nsection and image rules");
  const learnText = await createPost(a.token, { type: "POST", section: "UNILEARN", category: "DSA", content: `learn text ${stamp}` });
  check("a UniLearn text post is created", learnText.status === 201 && learnText.json?.data?.section === "UNILEARN", learnText.json);
  check("...tagged with the author's department (from the database)", learnText.json?.data?.department?.id === a.user.department.id, learnText.json?.data?.department);

  const imageOnPoll = await createPost(a.token, { type: "POLL", category: "DSA", content: "q", options: ["1", "2"], image: { publicId: "x", aspect: "1:1" } });
  check("a UniLearn poll with an image is refused (400)", imageOnPoll.status === 400, imageOnPoll.json);
  check("...with a message saying why", JSON.stringify(imageOnPoll.json).includes("not allowed in UniLearn"));
  const imageOnLearnText = await createPost(a.token, { type: "POST", section: "UNILEARN", content: "t", image: { publicId: "x", aspect: "1:1" } });
  check("a UniLearn text post with an image is refused (400)", imageOnLearnText.status === 400, imageOnLearnText.json);
  const imageOnTeam = await createPost(a.token, { type: "TEAM", title: "Proj", content: "d", skills: ["Go"], spots: 1, image: { publicId: "x", aspect: "1:1" } });
  check("a team post with an image is refused (400)", imageOnTeam.status === 400, imageOnTeam.json);
  const badAspect = await createPost(a.token, { type: "IMAGE", content: "", image: { publicId: "unilife/posts/x/abc", aspect: "16:9" } });
  check("a photo in any shape but 1:1 / 4:5 is refused (400)", badAspect.status === 400, badAspect.json);
  const photoOff = await createPost(a.token, { type: "IMAGE", content: "", image: { publicId: `unilife/posts/${a.id}/${"a".repeat(24)}`, aspect: "1:1" } });
  check("with uploads off, a photo post is refused before any row is written (503)", photoOff.status === 503, photoOff.json);
  const ticketOff = await call("POST", "/posts/image-upload", { token: a.token, body: { aspect: "4:5" } });
  check("with uploads off, the image ticket says so (503)", ticketOff.status === 503, ticketOff.json);
  const ticketBadAspect = await call("POST", "/posts/image-upload", { token: a.token, body: { aspect: "3:2" } });
  check("an image ticket for a bad shape is refused (400)", ticketBadAspect.status === 400, ticketBadAspect.json);

  // Raw SQL, as the privileged role (bypasses the API and RLS).
  const author = a.id;
  const uni = a.user.university.id;
  const insertPost = `INSERT INTO posts (id, "authorId", "universityId", type, section, content, "updatedAt"`;
  await refused(db, "SQL: a photo post in UniLearn is refused", `${insertPost}, "imageUrl", "imagePublicId", "imageWidth", "imageHeight", "imageAspect", "imageFormat") VALUES (gen_random_uuid(), $1, $2, 'IMAGE', 'UNILEARN', '', now(), 'https://x/y.jpg', 'p', 1080, 1080, 'SQUARE', 'jpg')`, [author, uni]);
  await accepted(db, "SQL: control - the same photo post in UniLife is accepted", `${insertPost}, "imageUrl", "imagePublicId", "imageWidth", "imageHeight", "imageAspect", "imageFormat") VALUES (gen_random_uuid(), $1, $2, 'IMAGE', 'UNILIFE', '', now(), 'https://x/y.jpg', 'p', 1080, 1080, 'SQUARE', 'jpg')`, [author, uni]);
  await refused(db, "SQL: a 16:9 image is refused", `${insertPost}, "imageUrl", "imagePublicId", "imageWidth", "imageHeight", "imageAspect", "imageFormat") VALUES (gen_random_uuid(), $1, $2, 'IMAGE', 'UNILIFE', '', now(), 'https://x/y.jpg', 'p', 1920, 1080, 'SQUARE', 'jpg')`, [author, uni]);
  await accepted(db, "SQL: control - a 1080x1350 image tagged 4:5 is accepted", `${insertPost}, "imageUrl", "imagePublicId", "imageWidth", "imageHeight", "imageAspect", "imageFormat") VALUES (gen_random_uuid(), $1, $2, 'IMAGE', 'UNILIFE', '', now(), 'https://x/y.jpg', 'p', 1080, 1350, 'PORTRAIT', 'jpg')`, [author, uni]);
  await refused(db, "SQL: a text post carrying an image is refused", `${insertPost}, "imageUrl", "imagePublicId", "imageWidth", "imageHeight", "imageAspect", "imageFormat") VALUES (gen_random_uuid(), $1, $2, 'POST', 'UNILIFE', 'x', now(), 'https://x/y.jpg', 'p', 1080, 1080, 'SQUARE', 'jpg')`, [author, uni]);
  await refused(db, "SQL: a poll in UniLife is refused", `${insertPost}) VALUES (gen_random_uuid(), $1, $2, 'POLL', 'UNILIFE', 'q', now())`, [author, uni]);
  await refused(db, "SQL: a confession in UniLearn is refused", `${insertPost}) VALUES (gen_random_uuid(), $1, $2, 'CONFESSION', 'UNILEARN', 'q', now())`, [author, uni]);
  await refused(db, "SQL: a post cannot move between sections", `UPDATE posts SET section = 'UNILIFE' WHERE id = $1`, [learnText.json?.data?.id]);
  const forged = await db.query(
    `${insertPost}, "departmentId") VALUES (gen_random_uuid(), $1, $2, 'POST', 'UNILEARN', 'forged', now(), $3) RETURNING "departmentId"`,
    [author, uni, c.user.department.id],
  );
  check("SQL: a forged department is replaced by the author's own", forged.rows[0].departmentId === a.user.department.id, forged.rows[0]);
  await db.query(`DELETE FROM posts WHERE content = 'forged' AND "authorId" = $1`, [author]);

  // ========================================================================= confessions
  console.log("\nanonymous confessions");
  const secret = `confession ${stamp}`;
  const conf = await createPost(a.token, { type: "CONFESSION", content: secret });
  const confId = conf.json?.data?.id;
  check("a confession is created (201)", conf.status === 201, conf.json);
  check("the create response has no author", conf.json?.data?.author === null && conf.json?.data?.anonymous === true);
  check("the author still knows it is theirs (viewer.isAuthor)", conf.json?.data?.viewer?.isAuthor === true);
  const confTitled = await createPost(a.token, { type: "CONFESSION", title: "Me", content: "x" });
  check("a confession with a title is refused (400)", confTitled.status === 400);

  const lifeFeedRaw = await call("GET", "/posts?limit=50&section=UNILIFE", { token: b.token });
  const confInFeed = (lifeFeedRaw.json?.data ?? []).find((post: any) => post.id === confId);
  check("another member sees the confession in UniLife", Boolean(confInFeed));
  check("...with author null", confInFeed?.author === null);
  const confJson = JSON.stringify(confInFeed ?? {});
  check("...and the author's id, name and email appear nowhere in it", !confJson.includes(a.id) && !confJson.includes(a.user.fullName) && !confJson.includes("smoke.student"));
  const detail = await call("GET", `/posts/${confId}`, { token: b.token });
  check("the detail response has no author either", detail.json?.data?.author === null && !detail.text.includes(a.id));
  const byAuthor = await feed(b.token, `&authorId=${a.id}&section=ALL`);
  check("the author's profile list never includes the confession (others)", !byAuthor.some((post) => post.id === confId));
  const byAuthorSelf = await feed(a.token, `&authorId=${a.id}&section=ALL`);
  check("...nor on their own profile", !byAuthorSelf.some((post) => post.id === confId));
  const legacyFeed = await feed(b.token, "");
  check("clients from before sections never receive a confession", !legacyFeed.some((post) => post.type === "CONFESSION"));
  const uprankOwn = await call("PUT", `/posts/${confId}/uprank`, { token: b.token });
  check("others can uprank a confession", uprankOwn.status === 200);
  const likeConf = await call("PUT", `/posts/${confId}/like`, { token: b.token });
  check("others can like a confession", likeConf.status === 200 && likeConf.json?.data?.likeCount === 1);

  const c1 = await call("POST", `/posts/${confId}/comments`, { token: b.token, body: { content: "b says hi" } });
  const c2 = await call("POST", `/posts/${confId}/comments`, { token: a.token, body: { content: "author replies" } });
  const c3 = await call("POST", `/posts/${confId}/comments`, { token: b.token, body: { content: "b again" } });
  const c4 = await call("POST", `/posts/${confId}/comments`, { token: d.token, body: { content: "d joins" } });
  check("comments on a confession are created", [c1, c2, c3, c4].every((r) => r.status === 201), c1.json);
  check("a comment on a confession has no author", c1.json?.data?.author === null && Boolean(c1.json?.data?.anonymous?.alias));
  const thread = await call("GET", `/posts/${confId}/comments`, { token: d.token });
  const rows = thread.json?.data ?? [];
  check("the thread carries no user ids", ![a.id, b.id, d.id].some((id) => thread.text.includes(id)));
  check("the confession's author is shown as 'Author'", rows[1]?.anonymous?.alias === "Author" && rows[1]?.anonymous?.isPostAuthor === true);
  check("one commenter keeps one alias within the post", rows[0]?.anonymous?.alias === rows[2]?.anonymous?.alias);
  check("different commenters get different aliases", rows[0]?.anonymous?.alias !== rows[3]?.anonymous?.alias);
  check("isMine marks the viewer's own comment only", rows[3]?.isMine === true && rows[0]?.isMine === false);
  const conf2 = await createPost(a.token, { type: "CONFESSION", content: `second ${stamp}` });
  const other = await call("POST", `/posts/${conf2.json?.data?.id}/comments`, { token: b.token, body: { content: "x" } });
  check("the same commenter has a different alias on another confession", other.json?.data?.anonymous?.alias !== rows[0]?.anonymous?.alias);
  const normalComment = await call("POST", `/posts/${oldBody.json?.data?.id}/comments`, { token: b.token, body: { content: "named" } });
  check("comments on ordinary posts are unchanged (named author)", normalComment.json?.data?.author?.id === b.id && normalComment.json?.data?.anonymous === null);
  await refused(db, "SQL: a confession cannot be turned into a named post", `UPDATE posts SET type = 'POST' WHERE id = $1`, [confId]);
  const deleteOwn = await call("DELETE", `/posts/${conf2.json?.data?.id}`, { token: a.token });
  check("the author can delete their own confession", deleteOwn.status === 200);
  const deleteOther = await call("DELETE", `/posts/${confId}`, { token: b.token });
  check("nobody else can (403)", deleteOther.status === 403);

  // 2 created above; the limit is 5 per 24 h and deleted ones still count.
  for (let i = 0; i < 3; i += 1) await createPost(a.token, { type: "CONFESSION", content: `fill ${i} ${stamp}` });
  const sixth = await createPost(a.token, { type: "CONFESSION", content: "one too many" });
  check("the 6th confession in 24 hours is refused (429)", sixth.status === 429, sixth.json);
  const otherPerson = await createPost(b.token, { type: "CONFESSION", content: `b confesses ${stamp}` });
  check("...but the limit is per person", otherPerson.status === 201);

  // ============================================================================= meetups
  console.log("\nmeetups (I'm in)");
  const soon = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
  const pastMeetup = await createPost(a.token, { type: "MEETUP", title: "Anyone up for cricket?", eventAt: new Date(Date.now() - 3600_000).toISOString() });
  check("a meetup in the past is refused (400)", pastMeetup.status === 400, pastMeetup.json);
  const meetup = await createPost(a.token, {
    type: "MEETUP",
    title: `Anyone up for cricket Saturday morning? ${stamp}`,
    meetupCategory: "SPORTS",
    location: "Main ground",
    eventAt: soon,
    spots: 1,
  });
  const meetupId = meetup.json?.data?.id;
  check("a meetup is created (201) in UniLife", meetup.status === 201 && meetup.json?.data?.section === "UNILIFE", meetup.json);
  check("...with its details, time and spots", meetup.json?.data?.details?.location === "Main ground" && meetup.json?.data?.participation?.spotsTotal === 1);
  const selfJoin = await call("PUT", `/posts/${meetupId}/participation`, { token: a.token });
  check("the author cannot join their own meetup (403)", selfJoin.status === 403);

  const racers = await Promise.all([b, c, d].map((who) => call("PUT", `/posts/${meetupId}/participation`, { token: who.token })));
  const winners = racers.filter((r) => r.status === 200);
  check("3 people racing for 1 spot: exactly 1 gets in", winners.length === 1, racers.map((r) => r.status));
  check("...the others get a clear 409, not a 500", racers.filter((r) => r.status === 409).length === 2, racers.map((r) => r.json?.error?.message));
  const count = await db.query(`SELECT "participantCount" n, (SELECT count(*)::int FROM post_participants WHERE "postId" = $1) rows FROM posts WHERE id = $1`, [meetupId]);
  check("participantCount equals the rows", count.rows[0].n === 1 && count.rows[0].rows === 1, count.rows[0]);
  const winnerToken = [b, c, d][racers.indexOf(winners[0]!)]!.token;
  const again = await call("PUT", `/posts/${meetupId}/participation`, { token: winnerToken });
  check("joining twice is idempotent (200, still 1)", again.status === 200 && again.json?.data?.participation?.count === 1);
  check("...and the viewer shows as joined with an avatar preview", again.json?.data?.participation?.joined === true && again.json?.data?.participation?.preview?.length === 1);
  const leave = await call("DELETE", `/posts/${meetupId}/participation`, { token: winnerToken });
  check("leaving frees the spot", leave.status === 200 && leave.json?.data?.participation?.count === 0 && leave.json?.data?.participation?.open === true);
  const closeByOther = await call("POST", `/posts/${meetupId}/close`, { token: b.token });
  check("only the author can close it (403)", closeByOther.status === 403);
  const close = await call("POST", `/posts/${meetupId}/close`, { token: a.token });
  check("the author closes it", close.status === 200 && close.json?.data?.status === "CLOSED");
  const joinClosed = await call("PUT", `/posts/${meetupId}/participation`, { token: b.token });
  check("a closed meetup cannot be joined (409)", joinClosed.status === 409);
  const open2 = await createPost(a.token, { type: "MEETUP", title: `Chai at 5? ${stamp}` });
  await db.query(`UPDATE posts SET "eventAt" = now() - interval '1 hour' WHERE id = $1`, [open2.json?.data?.id]);
  const expired = await call("GET", `/posts/${open2.json?.data?.id}`, { token: b.token });
  check("a meetup past its time is marked expired", expired.json?.data?.expired === true && expired.json?.data?.participation?.open === false);
  const joinExpired = await call("PUT", `/posts/${open2.json?.data?.id}/participation`, { token: b.token });
  check("...and cannot be joined (409)", joinExpired.status === 409);
  const joinText = await call("PUT", `/posts/${oldBody.json?.data?.id}/participation`, { token: b.token });
  check("a text post cannot be joined (400)", joinText.status === 400);

  // =================================================================== team / hackathon
  console.log("\nteammate calls and hackathon teams");
  const team = await createPost(a.token, {
    type: "TEAM",
    title: `Campus app ${stamp}`,
    content: "Building a lost & found app",
    skills: ["React Native", "Node"],
    spots: 1,
  });
  const teamId = team.json?.data?.id;
  check("a teammate call is created in UniLearn with the author's department", team.status === 201 && team.json?.data?.section === "UNILEARN" && team.json?.data?.department?.id === a.user.department.id, team.json);
  const selfAsk = await call("POST", `/posts/${teamId}/join-requests`, { token: a.token, body: { message: "me" } });
  check("the author cannot ask to join (403)", selfAsk.status === 403);
  const direct = await call("PUT", `/posts/${teamId}/participation`, { token: b.token });
  check("a team cannot be joined without a request (400)", direct.status === 400);
  await refused(db, "SQL: a team member without an accepted request is refused", `INSERT INTO post_participants ("postId", "userId") VALUES ($1, $2)`, [teamId, b.id]);

  const askB = await call("POST", `/posts/${teamId}/join-requests`, { token: b.token, body: { message: "I know React Native", skills: ["React Native"] } });
  check("b asks to join (201)", askB.status === 201 && askB.json?.data?.joinRequests?.mine?.status === "PENDING", askB.json);
  const askBAgain = await call("POST", `/posts/${teamId}/join-requests`, { token: b.token, body: { message: "again" } });
  check("asking twice is refused (409)", askBAgain.status === 409);
  const askD = await call("POST", `/posts/${teamId}/join-requests`, { token: d.token, body: { message: "Node here", skills: ["Node"] } });
  check("d asks too", askD.status === 201);

  const notes = await db.query(`SELECT "actorId", "readAt" FROM notifications WHERE "recipientId" = $1 AND type = 'JOIN_REQUEST' AND "postId" = $2`, [a.id, teamId]);
  check("the author has one JOIN_REQUEST Activity row for the post, refreshed by the latest", notes.rows.length === 1 && notes.rows[0].actorId === d.id && notes.rows[0].readAt === null, notes.rows);
  const listOther = await call("GET", `/posts/${teamId}/join-requests`, { token: b.token });
  check("only the author can list requests (403)", listOther.status === 403);
  const list = await call("GET", `/posts/${teamId}/join-requests`, { token: a.token });
  check("the author sees both requests with message and skills", list.json?.data?.length === 2 && list.json?.data?.[0]?.skills?.length === 1);
  check("...and no applicant email", !list.text.includes("smoke.student"));
  const authorView = await call("GET", `/posts/${teamId}`, { token: a.token });
  check("the author's view counts 2 pending", authorView.json?.data?.joinRequests?.pendingCount === 2);
  const otherView = await call("GET", `/posts/${teamId}`, { token: c.token });
  check("nobody else sees the pending count", otherView.json?.data?.joinRequests?.pendingCount === null);

  const reqB = list.json?.data?.find((r: any) => r.applicant.id === b.id);
  const reqD = list.json?.data?.find((r: any) => r.applicant.id === d.id);
  const answerByOther = await call("POST", `/join-requests/${reqB?.id}/accept`, { token: c.token });
  check("someone else cannot answer a request (404)", answerByOther.status === 404);
  const both = await Promise.all([
    call("POST", `/join-requests/${reqB?.id}/accept`, { token: a.token }),
    call("POST", `/join-requests/${reqD?.id}/accept`, { token: a.token }),
  ]);
  check("accepting two people for the last place at once: exactly one succeeds", both.filter((r) => r.status === 200).length === 1, both.map((r) => r.status));
  check("...the other is a 409, not a 500", both.filter((r) => r.status === 409).length === 1, both.map((r) => r.json?.error?.message));
  const afterFull = await call("GET", `/posts/${teamId}`, { token: c.token });
  check("the team closes itself when full", afterFull.json?.data?.status === "CLOSED" && afterFull.json?.data?.participation?.count === 1, afterFull.json?.data?.participation);
  const acceptedId = both[0]!.status === 200 ? b.id : d.id;
  const acceptedNote = await db.query(`SELECT count(*)::int n FROM notifications WHERE "recipientId" = $1 AND type = 'JOIN_ACCEPTED' AND "postId" = $2`, [acceptedId, teamId]);
  check("the accepted person gets a JOIN_ACCEPTED Activity row", acceptedNote.rows[0].n === 1);
  const askClosed = await call("POST", `/posts/${teamId}/join-requests`, { token: c.token, body: { message: "late" } });
  check("a closed team takes no new requests (409)", askClosed.status === 409);
  const loserId = acceptedId === b.id ? reqD?.id : reqB?.id;
  const decline = await call("POST", `/join-requests/${loserId}/decline`, { token: a.token });
  check("the author can still decline the other (200)", decline.status === 200);
  const declineTwice = await call("POST", `/join-requests/${loserId}/decline`, { token: a.token });
  check("a request is answered once (409)", declineTwice.status === 409);

  const hack = await createPost(b.token, {
    type: "HACKATHON",
    title: `HackSRM ${stamp}`,
    eventAt: soon,
    mode: "OFFLINE",
    currentMembers: 1,
    teamSizeCap: 3,
    rolesNeeded: ["Designer"],
    skills: ["Figma"],
  });
  const hackId = hack.json?.data?.id;
  check("a hackathon team is created with places = cap - current", hack.status === 201 && hack.json?.data?.participation?.spotsTotal === 2, hack.json);
  const hackFull = await createPost(b.token, { type: "HACKATHON", title: "Full", eventAt: soon, mode: "ONLINE", currentMembers: 3, teamSizeCap: 3 });
  check("a hackathon team that is already full is refused (400)", hackFull.status === 400);
  await call("POST", `/posts/${hackId}/join-requests`, { token: c.token, body: { message: "designer" } });
  await call("POST", `/posts/${hackId}/join-requests`, { token: d.token, body: { message: "dev" } });
  const withdraw = await call("DELETE", `/posts/${hackId}/join-requests/mine`, { token: d.token });
  check("an applicant can withdraw", withdraw.status === 200 && withdraw.json?.data?.joinRequests?.mine?.status === "WITHDRAWN");
  const reask = await call("POST", `/posts/${hackId}/join-requests`, { token: d.token, body: { message: "changed my mind" } });
  check("...and ask again after withdrawing", reask.status === 201 && reask.json?.data?.joinRequests?.mine?.status === "PENDING");
  const hackList = await call("GET", `/posts/${hackId}/join-requests`, { token: b.token });
  for (const request of hackList.json?.data ?? []) await call("POST", `/join-requests/${request.id}/accept`, { token: b.token });
  const hackAfter = await call("GET", `/posts/${hackId}`, { token: a.token });
  check("accepting both fills the team and closes it", hackAfter.json?.data?.status === "CLOSED" && hackAfter.json?.data?.participation?.count === 2);
  check("accepted members are shown on the post", hackAfter.json?.data?.participation?.preview?.length === 2);

  // ================================================================== department filter
  console.log("\nUniLearn department filter");
  const lawPost = await createPost(c.token, { type: "POST", section: "UNILEARN", category: "ACADEMICS", content: `law note ${stamp}` });
  check("a Law student's UniLearn post carries Law", lawPost.json?.data?.department?.shortName === "LAW", lawPost.json?.data?.department);
  const mineA = await feed(a.token, "&section=UNILEARN&department=mine");
  check("'mine' for an Engineering student has no Law posts", mineA.length > 0 && mineA.every((post) => post.department?.id === a.user.department.id), mineA.map((p) => p.department?.shortName));
  check("...and includes their own department's posts", mineA.some((post) => post.id === learnText.json?.data?.id));
  const allA = await feed(a.token, "&section=UNILEARN&department=all");
  check("'all' includes the Law post", allA.some((post) => post.id === lawPost.json?.data?.id));
  const lawOnly = await feed(a.token, `&section=UNILEARN&department=${c.user.department.id}`);
  check("a specific department shows only that department", lawOnly.length > 0 && lawOnly.every((post) => post.department?.shortName === "LAW"));
  const mineC = await feed(c.token, "&section=UNILEARN&department=mine");
  check("'mine' for the Law student shows Law only", mineC.some((post) => post.id === lawPost.json?.data?.id) && mineC.every((post) => post.department?.shortName === "LAW"));
  const everyLearn = await feed(a.token, "&section=UNILEARN");
  check("the UniLearn feed holds only UniLearn posts", everyLearn.every((post) => post.section === "UNILEARN"));
  const everyLife = await feed(c.token, "&section=UNILIFE");
  check("UniLife is not filtered by department (Law sees Engineering posts)", everyLife.some((post) => post.id === meetupId));
  check("the UniLife feed holds only UniLife posts", everyLife.every((post) => post.section === "UNILIFE"));
  const badDept = await call("GET", "/posts?section=UNILEARN&department=nonsense", { token: a.token });
  check("a malformed department is refused (400)", badDept.status === 400);

  // Paging with the filter on: 1 at a time equals one big page, no duplicates.
  const big = await feed(a.token, "&section=UNILEARN&department=mine&sort=latest");
  const pagedIds: string[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 60; i += 1) {
    const page: any = await call("GET", `/posts?limit=2&section=UNILEARN&department=mine&sort=latest${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { token: a.token });
    pagedIds.push(...(page.json?.data ?? []).map((post: any) => post.id));
    cursor = page.json?.pagination?.nextCursor ?? null;
    if (!cursor) break;
  }
  check("filtered paging 2-at-a-time equals one page, no duplicates", JSON.stringify(pagedIds) === JSON.stringify(big.map((post) => post.id)) && new Set(pagedIds).size === pagedIds.length, { paged: pagedIds.length, big: big.length });

  // ============================================================================ likes
  console.log("\nlikes on new post types (the double-tap path is the same PUT)");
  const like1 = await call("PUT", `/posts/${meetupId}/like`, { token: b.token });
  const like2 = await call("PUT", `/posts/${meetupId}/like`, { token: b.token });
  check("liking a meetup twice counts once (double tap is idempotent)", like1.json?.data?.likeCount === 1 && like2.json?.data?.likeCount === 1);
}

async function main() {
  console.log(`Section smoke test (API on :${PORT}, photo upload off)`);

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
    await run(db);
  } finally {
    api.kill();
    await db.end();
  }

  if (/Unhandled error|INTERNAL_ERROR|"status":500/.test(log)) {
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
  console.error("\nSection smoke test crashed:", error);
  process.exit(1);
});
