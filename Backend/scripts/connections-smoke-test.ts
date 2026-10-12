/**
 * End-to-end test of connections, post expiry and the 6 Oct 2026 profile changes:
 *   connection rules (duplicates, self, either-direction pending, auto-accept, races), the
 *   72-hour cooldown after a rejection, cancel / remove, mutual connections, the "100+" count
 *   cap and privacy (no one's list is ever returned), the feed's connection badge and
 *   Connections filter, the realtime "post.created" pin, like notifications, the notification
 *   contract for old clients, the expiry sweeper (meetups, polls / quizzes, full teams -
 *   including the cancel-on-withdraw case and idempotency), team purpose, DOB / bio rules.
 *
 *   npm run smoke:connections     (needs nothing running; afterwards: npm run db:clean-test)
 *
 * Starts its own API instance on :4400 with photo upload off and the expiry sweeper running
 * every second; schedules are moved into the past with SQL instead of waiting for real time.
 * Every database rule is also attacked with raw SQL as the privileged role, with a control.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { Client } from "pg";
import { register } from "./smoke-kit";

const PORT = 4400;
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs: number): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return true;
    await sleep(250);
  }
  return predicate();
}

/** The per-IP write limiter is real behaviour; wait its window out instead of failing. */
async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any; text: string }> {
  for (let attempt = 0; ; attempt += 1) {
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
    const throttled = response.status === 429 && /too quickly/i.test(json?.error?.message ?? "");
    if (!throttled || attempt >= 20) return { status: response.status, json, text };
    await sleep(4000);
  }
}

interface Account {
  id: string;
  token: string;
  user: any;
}

async function signUp(label: string, domain = STUDENT_DOMAIN): Promise<Account> {
  const email = `smoke.student.conn${label}.${stamp}@${domain}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", { body: { email, code: requested.json?.data?.devCode } });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  return { id: verified.json.data.user.id, token: verified.json.data.tokens.accessToken, user: verified.json.data.user };
}

async function member(label: string): Promise<Account> {
  const account = await signUp(label);
  account.user = await register(call, account, `Conn ${label} ${stamp}`);
  return account;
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

const connect = (from: Account, to: Account) => call("POST", "/connections", { token: from.token, body: { userId: to.id } });
const profile = (viewer: Account, target: Account) => call("GET", `/users/${target.id}`, { token: viewer.token });
const notifications = async (account: Account, scope = "all") =>
  (await call("GET", `/notifications?limit=50&scope=${scope}`, { token: account.token })).json?.data ?? [];

async function feed(token: string, query: string): Promise<any[]> {
  return (await call("GET", `/posts?limit=50${query}`, { token })).json?.data ?? [];
}

async function pairRows(db: Client, a: Account, b: Account) {
  const key = [a.id, b.id].sort().join(":");
  return (await db.query(`SELECT * FROM connections WHERE "pairKey" = $1`, [key])).rows;
}

/** Make two accounts connected without going through the API (fixtures for later sections). */
async function connectDirect(db: Client, a: Account, b: Account) {
  const [low, high] = [a.id, b.id].sort();
  await db.query(
    `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", status, "respondedAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, $3, 'ACCEPTED', now(), now())`,
    [a.id, b.id, `${low}:${high}`],
  );
}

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

const countRows = async (db: Client, sql: string, params: unknown[]) => (await db.query(sql, params)).rows[0].n as number;
const notificationCount = (db: Client, postId: string, type: string) =>
  countRows(db, `SELECT count(*)::int n FROM notifications WHERE "postId" = $1 AND type::text = $2`, [postId, type]);

async function run(db: Client) {
  const a = await member("a");
  const b = await member("b");
  const c = await member("c");
  const d = await member("d");
  const e = await member("e");
  const f = await member("f");
  const g = await member("g");
  const h = await member("h");

  // ============================================================== requests and duplicates
  console.log("\nconnection requests");
  const self = await connect(a, a);
  check("connecting to yourself is refused (400)", self.status === 400, self.json);

  const first = await connect(a, b);
  check("Connect sends a request (201 request_sent)", first.status === 201 && first.json?.data?.outcome === "request_sent", first.json);
  check("...and the sender now sees 'outgoing'", first.json?.data?.connection?.status === "outgoing");
  const again = await connect(a, b);
  check("tapping Connect again changes nothing (200 request_pending)", again.status === 200 && again.json?.data?.outcome === "request_pending", again.json);
  check("...exactly one row exists for the pair", (await pairRows(db, a, b)).length === 1);

  const bSees = await profile(b, a);
  check("the receiver's profile view says 'incoming'", bSees.json?.data?.connection?.status === "incoming", bSees.json?.data?.connection);
  const aSees = await profile(a, b);
  check("the sender's profile view says 'outgoing'", aSees.json?.data?.connection?.status === "outgoing");

  const requests = await call("GET", "/connections/requests", { token: b.token });
  check("the receiver's Activity lists the request with the sender's card", requests.json?.data?.some((item: any) => item.requester?.id === a.id));
  check("...without the sender's email", !requests.text.includes("@"));
  const summary = await call("GET", "/connections/summary", { token: b.token });
  check("summary counts 1 pending request for the receiver", summary.json?.data?.pendingIncoming === 1, summary.json);

  const bNotes = await notifications(b);
  const requestNote = bNotes.find((item: any) => item.type === "CONNECTION_REQUEST");
  check("the receiver gets a CONNECTION_REQUEST notification (scope=all)", !!requestNote && requestNote.actor?.id === a.id, bNotes);
  check("...about a connection, not a post", requestNote?.post === null && requestNote?.connection?.status === "PENDING");
  const legacyNotes = await notifications(b, "legacy");
  check("old clients (no scope) never receive a notification without a post", legacyNotes.every((item: any) => item.post), legacyNotes);
  const legacyUnread = await call("GET", "/notifications/unread-count", { token: b.token });
  const allUnread = await call("GET", "/notifications/unread-count?scope=all", { token: b.token });
  check("unread counts follow the scope too", legacyUnread.json?.data?.count === 0 && allUnread.json?.data?.count >= 1, [legacyUnread.json, allUnread.json]);

  // Both tap Connect on each other at the same moment: one row, and it ends up connected.
  const racers = await Promise.all([connect(c, d), connect(d, c)]);
  const raceRows = await pairRows(db, c, d);
  check("both tapping Connect at once makes exactly one row", raceRows.length === 1, racers.map((r) => r.json));
  check("...and it ends connected (the second tap accepts the first)", raceRows[0]?.status === "ACCEPTED", raceRows);
  const burst = await Promise.all(Array.from({ length: 5 }, () => connect(e, f)));
  check("5 concurrent requests from one person create one row", (await pairRows(db, e, f)).length === 1, burst.map((r) => r.status));

  // ============================================================ answering: accept / auto-accept
  console.log("\naccepting");
  const outsider = await call("POST", `/connections/${(await pairRows(db, e, f))[0].id}/accept`, { token: a.token });
  check("someone else cannot accept a request (404)", outsider.status === 404, outsider.json);
  const senderAccept = await call("POST", `/connections/${(await pairRows(db, e, f))[0].id}/accept`, { token: e.token });
  check("the sender cannot accept their own request (404)", senderAccept.status === 404, senderAccept.json);
  const efAccept = await call("POST", `/connections/${(await pairRows(db, e, f))[0].id}/accept`, { token: f.token });
  check("the receiver accepts (200, connected)", efAccept.status === 200 && efAccept.json?.data?.connection?.status === "connected", efAccept.json);
  const twice = await call("POST", `/connections/${(await pairRows(db, e, f))[0].id}/accept`, { token: f.token });
  check("accepting twice is a 409, not a second connection", twice.status === 409, twice.json);
  const eNotes = await notifications(e);
  check("the sender gets CONNECTION_ACCEPTED", eNotes.some((item: any) => item.type === "CONNECTION_ACCEPTED" && item.actor?.id === f.id), eNotes);

  const reverse = await connect(b, a); // a asked b earlier
  check("Connect on someone who already asked you accepts it (outcome connected)", reverse.json?.data?.outcome === "connected", reverse.json);
  check("...and the pair is ACCEPTED in the database", (await pairRows(db, a, b))[0]?.status === "ACCEPTED");
  const alreadyConnected = await connect(a, b);
  check("Connect when already connected is harmless (already_connected)", alreadyConnected.json?.data?.outcome === "already_connected", alreadyConnected.json);
  const bothSee = [(await profile(a, b)).json?.data, (await profile(b, a)).json?.data];
  check("both members now see 'connected' and a count of 1", bothSee.every((p) => p?.connection?.status === "connected" && p?.connectionCount?.count === 1), bothSee.map((p) => [p?.connection, p?.connectionCount]));

  // =============================================================== rejection and cooldown
  console.log("\nrejection and the 72-hour cooldown");
  await connect(g, h);
  const ghId = (await pairRows(db, g, h))[0].id;
  const reject = await call("POST", `/connections/${ghId}/reject`, { token: h.token });
  check("the receiver rejects (200)", reject.status === 200, reject.json);
  const ghRow = (await pairRows(db, g, h))[0];
  const cooldownHours = (new Date(ghRow.cooldownUntil).getTime() - new Date(ghRow.respondedAt).getTime()) / 3_600_000;
  check("the row stores a cooldown of exactly 72 hours", Math.abs(cooldownHours - 72) < 0.01, ghRow);
  const gView = await profile(g, h);
  check("the requester's button turns neutral ('unavailable')", gView.json?.data?.connection?.status === "unavailable", gView.json?.data?.connection);
  check("...with no date or reason in the state", JSON.stringify(gView.json?.data?.connection) === '{"status":"unavailable"}');
  const retry = await connect(g, h);
  check("asking again within 72 hours is refused (409)", retry.status === 409, retry.json);
  check("...with a clear, neutral error and the reason in details", retry.json?.error?.details?.reason === "cooldown" && !/reject/i.test(retry.json?.error?.message ?? ""), retry.json);
  const gNotes = await notifications(g);
  check("the rejected requester gets no notification about it", !gNotes.some((item: any) => item.connection?.id === ghId), gNotes);
  check("the person who rejected sees plain 'none'", (await profile(h, g)).json?.data?.connection?.status === "none");

  await db.query(`UPDATE connections SET "cooldownUntil" = now() - interval '1 second' WHERE id = $1`, [ghId]);
  const afterCooldown = await connect(g, h);
  check("after the cooldown the requester can ask again (201)", afterCooldown.status === 201 && afterCooldown.json?.data?.outcome === "request_sent", afterCooldown.json);
  check("...reusing the pair's single row", (await pairRows(db, g, h)).length === 1 && (await pairRows(db, g, h))[0].status === "PENDING");
  await call("POST", `/connections/${ghId}/reject`, { token: h.token });
  const rejecterAsks = await connect(h, g);
  check("the person who rejected may reach out at any time (201)", rejecterAsks.status === 201, rejecterAsks.json);
  check("...the row now points the other way", (await pairRows(db, g, h))[0].requesterId === h.id);

  // ================================================================ cancel and remove
  console.log("\ncancel and remove");
  const receiverDelete = await call("DELETE", `/connections/${ghId}`, { token: g.token });
  check("the receiver cannot delete a pending request - they answer it (409)", receiverDelete.status === 409, receiverDelete.json);
  const strangerDelete = await call("DELETE", `/connections/${ghId}`, { token: a.token });
  check("a stranger cannot touch the pair (404)", strangerDelete.status === 404, strangerDelete.json);
  const cancel = await call("DELETE", `/connections/${ghId}`, { token: h.token });
  check("the sender cancels their pending request (200)", cancel.status === 200 && cancel.json?.data?.connection?.status === "none", cancel.json);
  check("...the row is gone", (await pairRows(db, g, h)).length === 0);
  check("...and its notification went with it", (await countRows(db, `SELECT count(*)::int n FROM notifications WHERE "connectionId" = $1`, [ghId])) === 0);

  const efId = (await pairRows(db, e, f))[0].id;
  const remove = await call("DELETE", `/connections/${efId}`, { token: f.token });
  check("either member can remove a connection (200)", remove.status === 200, remove.json);
  check("...both counts drop back to 0", (await profile(a, e)).json?.data?.connectionCount?.count === 0 && (await profile(a, f)).json?.data?.connectionCount?.count === 0);
  check("...and the pair can start over", (await connect(e, f)).status === 201);

  // ======================================================================== mutual
  console.log("\nmutual connections and privacy");
  // a-b connected (above); c-d connected (race). Add a-c, b-c, b-d, a-g.
  await connectDirect(db, a, c);
  await connectDirect(db, b, c);
  await connectDirect(db, b, d);
  await connectDirect(db, a, g);
  const aOnB = (await profile(a, b)).json?.data;
  check("a sees exactly 1 mutual connection with b (c)", aOnB?.mutualConnections?.count === 1 && aOnB?.mutualConnections?.preview?.[0]?.id === c.id, aOnB?.mutualConnections);
  const mutualList = await call("GET", `/users/${b.id}/mutual-connections`, { token: a.token });
  const mutualIds = (mutualList.json?.data?.users ?? []).map((user: any) => user.id);
  check("the mutual list is only the intersection (c, not d or g)", mutualIds.length === 1 && mutualIds[0] === c.id, mutualList.json);
  check("b's count is exact (3: a, c, d)", aOnB?.connectionCount?.count === 3 && aOnB?.connectionCount?.capped === false, aOnB?.connectionCount);
  const bProfileText = (await profile(a, b)).text;
  check("b's profile never names b's other connections (d)", !bProfileText.includes(d.id));
  check("b's profile carries no email address", !bProfileText.includes("@"));
  const noList = await call("GET", "/connections", { token: a.token });
  check("there is no endpoint listing connections (GET /connections is 404)", noList.status === 404, noList.status);
  const noOthersList = await call("GET", `/users/${b.id}/connections`, { token: a.token });
  check("...nor one for another member's list", noOthersList.status === 404, noOthersList.status);
  check("mutual connections with yourself are empty", (await call("GET", `/users/${a.id}/mutual-connections`, { token: a.token })).json?.data?.count === 0);

  // ===================================================================== count cap
  console.log("\nconnection count cap (100+)");
  const university = a.user.university.id;
  const fake = await db.query<{ id: string }>(
    `INSERT INTO users (id, email, "fullName", role, "verificationStatus", "universityId", "authProviders", "profileCompletedAt", "updatedAt")
     SELECT gen_random_uuid(), 'smoke.student.capfill' || n || '.' || $1::text || '@' || $2::text, 'Cap Fill ' || n, 'STUDENT', 'VERIFIED_STUDENT', $3::uuid, '{EMAIL}', now(), now()
       FROM generate_series(1, 104) AS n
     RETURNING id`,
    [String(stamp), STUDENT_DOMAIN, university],
  );
  const fakeIds = fake.rows.map((row) => row.id);
  const connectMany = async (ids: string[]) => {
    await db.query(
      `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", status, "respondedAt", "updatedAt")
       SELECT gen_random_uuid(), $1::uuid, other, LEAST($1::uuid, other)::text || ':' || GREATEST($1::uuid, other)::text, 'ACCEPTED', now(), now()
         FROM unnest($2::uuid[]) AS other`,
      [h.id, ids],
    );
  };
  await connectMany(fakeIds.slice(0, 99));
  const at99 = (await profile(a, h)).json?.data?.connectionCount;
  check("99 connections show as exactly 99", at99?.count === 99 && at99?.capped === false, at99);
  await connectMany(fakeIds.slice(99, 100));
  const at100 = (await profile(a, h)).json?.data?.connectionCount;
  check("100 connections show as 100+ (count 100, capped)", at100?.count === 100 && at100?.capped === true, at100);
  await connectMany(fakeIds.slice(100));
  const past = await profile(a, h);
  check("104 connections still show as 100+ - the exact number is never sent", past.json?.data?.connectionCount?.count === 100 && past.json?.data?.connectionCount?.capped === true && !/"count":\s*104/.test(past.text), past.json?.data?.connectionCount);
  const ownSummary = await call("GET", "/connections/summary", { token: h.token });
  check("...not even to the member themselves", ownSummary.json?.data?.connectionCount?.count === 100 && ownSummary.json?.data?.connectionCount?.capped === true, ownSummary.json);

  // =========================================================== feed: badge, filter, pin
  console.log("\nfeed: connection badge, Connections filter, realtime pin");
  const bSocket = new Listener(b.token);
  const fSocket = new Listener(f.token);
  await Promise.all([bSocket.ready, fSocket.ready]);

  const aPost = await call("POST", "/posts", { token: a.token, body: { type: "POST", section: "UNILIFE", content: `conn post ${stamp}` } });
  const aPostId = aPost.json?.data?.id;
  check("a posts (201)", aPost.status === 201, aPost.json);
  check("b (connected to a) gets a realtime post.created to pin it", await waitFor(() => bSocket.events.some((ev) => ev.type === "post.created" && ev.postId === aPostId && ev.section === "UNILIFE"), 5000), bSocket.events);
  check("f (not connected to a) gets nothing", !fSocket.events.some((ev) => ev.type === "post.created"));

  const confession = await call("POST", "/posts", { token: a.token, body: { type: "CONFESSION", content: `conn confession ${stamp}` } });
  const confessionId = confession.json?.data?.id;
  await sleep(800);
  check("a confession is never announced to connections", !bSocket.events.some((ev) => ev.postId === confessionId));

  const bLife = await feed(b.token, "&section=UNILIFE");
  const seenByB = bLife.find((post) => post.id === aPostId);
  check("b's feed marks a's post as from a connection", seenByB?.viewer?.isConnection === true, seenByB?.viewer);
  check("...but never a confession", bLife.find((post) => post.id === confessionId)?.viewer?.isConnection === false);
  check("f's feed does not mark it", (await feed(f.token, "&section=UNILIFE")).find((post) => post.id === aPostId)?.viewer?.isConnection === false);
  check("a's own post is not marked for a", (await feed(a.token, "&section=UNILIFE")).find((post) => post.id === aPostId)?.viewer?.isConnection === false);

  const fPost = await call("POST", "/posts", { token: f.token, body: { type: "POST", section: "UNILIFE", content: `stranger post ${stamp}` } });
  const onlyConnections = await feed(b.token, "&section=UNILIFE&from=connections");
  check("from=connections shows a's post", onlyConnections.some((post) => post.id === aPostId));
  check("...hides a non-connection's post", !onlyConnections.some((post) => post.id === fPost.json?.data?.id));
  check("...and never includes confessions", !onlyConnections.some((post) => post.type === "CONFESSION"));
  check("every post under from=connections is by a connection", onlyConnections.every((post) => post.viewer?.isConnection === true), onlyConnections.map((post) => post.author?.id));
  const lonely = await feed(f.token, "&section=UNILIFE&from=connections");
  check("someone with no connections gets an empty Connections feed", lonely.length === 0, lonely.length);
  const defaultFeed = await feed(b.token, "&section=UNILIFE");
  check("the default feed is unchanged (still shows non-connections)", defaultFeed.some((post) => post.id === fPost.json?.data?.id));

  // ============================================================ like notifications
  console.log("\nwho liked your post");
  await call("PUT", `/posts/${aPostId}/like`, { token: b.token });
  const liked = (await notifications(a)).filter((item: any) => item.type === "POST_LIKED" && item.post?.id === aPostId);
  check("a liked post notifies its author, naming the liker", liked.length === 1 && liked[0].actor?.id === b.id, liked);
  await call("PUT", `/posts/${aPostId}/like`, { token: b.token });
  await call("DELETE", `/posts/${aPostId}/like`, { token: b.token });
  await call("PUT", `/posts/${aPostId}/like`, { token: f.token });
  const likeRows = await notificationCount(db, aPostId, "POST_LIKED");
  check("likes keep one row per post, refreshed to the latest liker", likeRows === 1 && (await notifications(a)).find((item: any) => item.type === "POST_LIKED")?.actor?.id === f.id, likeRows);
  await call("PUT", `/posts/${aPostId}/like`, { token: a.token });
  check("liking your own post notifies nobody", (await notificationCount(db, aPostId, "POST_LIKED")) === 1);
  check("old clients never see like notifications", !(await notifications(a, "legacy")).some((item: any) => item.type === "POST_LIKED"));
  bSocket.close();
  fSocket.close();

  // ======================================================================== expiry
  console.log("\npoll and quiz expiry");
  const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const tooSoon = await call("POST", "/posts", { token: a.token, body: { type: "POLL", content: "q?", options: ["x", "y"], expiresAt: inMinutes(1) } });
  check("a poll closing in under 5 minutes is refused (400)", tooSoon.status === 400, tooSoon.json);
  const tooLate = await call("POST", "/posts", { token: a.token, body: { type: "POLL", content: "q?", options: ["x", "y"], expiresAt: inMinutes(60 * 24 * 40) } });
  check("a poll open for more than 30 days is refused (400)", tooLate.status === 400, tooLate.json);
  const forever = await call("POST", "/posts", { token: a.token, body: { type: "POLL", content: `forever ${stamp}`, options: ["x", "y"] } });
  check("a poll without expiresAt (old clients) never expires", forever.status === 201 && forever.json?.data?.expiresAt === null && forever.json?.data?.autoDeleteAt === null, forever.json?.data);

  const poll = await call("POST", "/posts", { token: a.token, body: { type: "POLL", content: `expiring poll ${stamp}`, options: ["Yes", "No"], expiresAt: inMinutes(60) } });
  const pollId = poll.json?.data?.id;
  const pollRow = (await db.query(`SELECT "expiresAt", "autoDeleteAt", "autoDeleteWarnAt" FROM posts WHERE id = $1`, [pollId])).rows[0];
  check("a poll stores its closing time and a removal 1 hour after it", pollRow && new Date(pollRow.autoDeleteAt).getTime() - new Date(pollRow.expiresAt).getTime() === 3_600_000 && new Date(pollRow.autoDeleteWarnAt).getTime() === new Date(pollRow.expiresAt).getTime(), pollRow);
  await call("POST", `/posts/${pollId}/vote`, { token: b.token, body: { optionId: poll.json.data.poll.options[0].id } });
  const beforeClose = (await call("GET", `/posts/${pollId}`, { token: f.token })).json?.data;
  check("while open, a non-voter sees no results", beforeClose?.poll?.resultsVisible === false && beforeClose?.poll?.closed === false);

  await db.query(`UPDATE posts SET "expiresAt" = now() - interval '1 second', "autoDeleteWarnAt" = now() - interval '1 second' WHERE id = $1`, [pollId]);
  const closedPoll = (await call("GET", `/posts/${pollId}`, { token: f.token })).json?.data;
  check("once closed, everyone sees the final results", closedPoll?.poll?.closed === true && closedPoll?.poll?.resultsVisible === true && closedPoll?.poll?.options?.[0]?.voteCount === 1, closedPoll?.poll);
  const lateVote = await call("POST", `/posts/${pollId}/vote`, { token: f.token, body: { optionId: poll.json.data.poll.options[1].id } });
  check("voting on a closed poll is refused (409)", lateVote.status === 409, lateVote.json);
  check("the sweeper warns the author once voting closes", await waitFor(async () => (await notificationCount(db, pollId, "POST_EXPIRING")) === 1, 8000));
  await sleep(2500);
  check("...exactly once, however many sweeps run", (await notificationCount(db, pollId, "POST_EXPIRING")) === 1);
  check("the post is still up during the grace window", (await call("GET", `/posts/${pollId}`, { token: b.token })).status === 200);

  await db.query(`UPDATE posts SET "autoDeleteAt" = now() - interval '1 second' WHERE id = $1`, [pollId]);
  check("after the grace window the sweeper removes it (404)", await waitFor(async () => (await call("GET", `/posts/${pollId}`, { token: b.token })).status === 404, 8000));
  const pollAfter = (await db.query(`SELECT "isDeleted", "autoDeletedAt" FROM posts WHERE id = $1`, [pollId])).rows[0];
  check("...as a soft delete stamped autoDeletedAt", pollAfter.isDeleted === true && pollAfter.autoDeletedAt !== null, pollAfter);
  await sleep(2500);
  check("the author gets exactly one POST_EXPIRED notification", (await notificationCount(db, pollId, "POST_EXPIRED")) === 1);
  const expiredNote = (await notifications(a)).find((item: any) => item.type === "POST_EXPIRED" && item.post?.id === pollId);
  check("...listed in Activity even though the post is gone (post.deleted)", expiredNote?.post?.deleted === true, expiredNote);
  check("...but the warning row for the deleted post is hidden", !(await notifications(a)).some((item: any) => item.type === "POST_EXPIRING" && item.post?.id === pollId));
  check("old clients never see removal notices", !(await notifications(a, "legacy")).some((item: any) => item.post?.id === pollId));
  check("the removed poll is gone from every feed", !(await feed(b.token, "&section=UNILEARN")).some((post) => post.id === pollId));

  const quiz = await call("POST", "/posts", { token: a.token, body: { type: "QUIZ", content: `expiring quiz ${stamp}`, options: ["A", "B"], correctOptionIndex: 1, expiresAt: inMinutes(30) } });
  const quizId = quiz.json?.data?.id;
  check("an open quiz hides its answer", (await call("GET", `/posts/${quizId}`, { token: f.token })).json?.data?.quiz?.correctOptionId === null);
  await db.query(`UPDATE posts SET "expiresAt" = now() - interval '1 second', "autoDeleteWarnAt" = now() - interval '1 second' WHERE id = $1`, [quizId]);
  const closedQuiz = (await call("GET", `/posts/${quizId}`, { token: f.token })).json?.data?.quiz;
  check("a closed quiz reveals the answer and results to everyone", closedQuiz?.closed === true && closedQuiz?.correctOptionId === quiz.json.data.quiz.options[1].id, closedQuiz);
  const lateAnswer = await call("POST", `/posts/${quizId}/answer`, { token: f.token, body: { optionId: quiz.json.data.quiz.options[1].id } });
  check("answering a closed quiz is refused (409)", lateAnswer.status === 409, lateAnswer.json);

  console.log("\n'Anyone up for' meetups");
  const meetup = await call("POST", "/posts", { token: a.token, body: { type: "MEETUP", title: `Cricket ${stamp}`, eventAt: inMinutes(90) } });
  const meetupId = meetup.json?.data?.id;
  const meetupRow = (await db.query(`SELECT "eventAt", "autoDeleteAt", "autoDeleteWarnAt" FROM posts WHERE id = $1`, [meetupId])).rows[0];
  check("a meetup is scheduled for removal 30 minutes after its start, warning at the start", new Date(meetupRow.autoDeleteAt).getTime() - new Date(meetupRow.eventAt).getTime() === 1_800_000 && new Date(meetupRow.autoDeleteWarnAt).getTime() === new Date(meetupRow.eventAt).getTime(), meetupRow);
  check("before the start it has not started", meetup.json?.data?.expired === false);
  await db.query(`UPDATE posts SET "eventAt" = now() - interval '1 minute', "autoDeleteWarnAt" = now() - interval '1 minute', "autoDeleteAt" = now() + interval '29 minutes' WHERE id = $1`, [meetupId]);
  check("after the start it shows as started", (await call("GET", `/posts/${meetupId}`, { token: b.token })).json?.data?.expired === true);
  check("the author is told the event has started (POST_EXPIRING)", await waitFor(async () => (await notificationCount(db, meetupId, "POST_EXPIRING")) === 1, 8000));
  await db.query(`UPDATE posts SET "autoDeleteAt" = now() - interval '1 second' WHERE id = $1`, [meetupId]);
  check("30 minutes after the start it is removed", await waitFor(async () => (await call("GET", `/posts/${meetupId}`, { token: b.token })).status === 404, 8000));
  check("...and its author is told (POST_EXPIRED)", await waitFor(async () => (await notificationCount(db, meetupId, "POST_EXPIRED")) === 1, 5000));
  const noTime = await call("POST", "/posts", { token: a.token, body: { type: "MEETUP", title: `Chai sometime ${stamp}` } });
  check("a meetup without a time is never scheduled for removal", noTime.json?.data?.autoDeleteAt === null, noTime.json?.data);

  const missed = await call("POST", "/posts", { token: a.token, body: { type: "MEETUP", title: `Missed ${stamp}`, eventAt: inMinutes(120) } });
  const missedId = missed.json?.data?.id;
  // The server was "down" past both the warning and the removal: it removes without a stale warning.
  await db.query(`UPDATE posts SET "eventAt" = now() - interval '2 hours', "autoDeleteWarnAt" = now() - interval '2 hours', "autoDeleteAt" = now() - interval '90 minutes' WHERE id = $1`, [missedId]);
  check("a removal missed while the server was down happens on the next sweep", await waitFor(async () => (await notificationCount(db, missedId, "POST_EXPIRED")) === 1, 8000));
  check("...without a pointless warning first", (await notificationCount(db, missedId, "POST_EXPIRING")) === 0);

  // ============================================================== full teams
  console.log("\nfull team / hackathon posts");
  const badPurpose = await call("POST", "/posts", { token: a.token, body: { type: "TEAM", title: "Proj", content: "d", skills: ["Go"], spots: 1, purpose: "OTHER" } });
  check("'Other' without saying what for is refused (400)", badPurpose.status === 400, badPurpose.json);
  const strayOther = await call("POST", "/posts", { token: a.token, body: { type: "TEAM", title: "Proj", content: "d", skills: ["Go"], spots: 1, purpose: "RESEARCH", purposeOther: "x y" } });
  check("own words with a listed purpose are refused (400)", strayOther.status === 400, strayOther.json);
  const team = await call("POST", "/posts", { token: a.token, body: { type: "TEAM", category: "RESEARCH", title: `Team ${stamp}`, content: "Need one", skills: ["Go"], spots: 1, purpose: "OTHER", purposeOther: "Robotics club" } });
  const teamId = team.json?.data?.id;
  check("a team post stores what the teammate is for", team.json?.data?.details?.purpose === "OTHER" && team.json?.data?.details?.purposeOther === "Robotics club", team.json?.data?.details);
  const legacyTeam = await call("POST", "/posts", { token: a.token, body: { type: "TEAM", title: `Old team ${stamp}`, content: "x", skills: ["Go"], spots: 1 } });
  check("a team post without a purpose (old clients) still works", legacyTeam.status === 201 && !("purpose" in (legacyTeam.json?.data?.details ?? {})), legacyTeam.json);

  const fill = async (applicant: Account) => {
    await call("POST", `/posts/${teamId}/join-requests`, { token: applicant.token, body: { message: "me!", skills: [] } });
    const list = await call("GET", `/posts/${teamId}/join-requests`, { token: a.token });
    const pending = list.json?.data?.find((item: any) => item.applicant.id === applicant.id && item.status === "PENDING");
    return call("POST", `/join-requests/${pending?.id}/accept`, { token: a.token });
  };
  const filled = await fill(b);
  check("accepting the last place fills the team", filled.status === 200 && filled.json?.data?.post?.status === "CLOSED", filled.json);
  const teamRow = (await db.query(`SELECT "fullAt", "autoDeleteAt", "autoDeleteWarnAt" FROM posts WHERE id = $1`, [teamId])).rows[0];
  check("...which starts a 1-hour removal timer (warning 10 minutes before)", teamRow.fullAt && new Date(teamRow.autoDeleteAt).getTime() - new Date(teamRow.fullAt).getTime() === 3_600_000 && new Date(teamRow.autoDeleteAt).getTime() - new Date(teamRow.autoDeleteWarnAt).getTime() === 600_000, teamRow);
  const fullNote = (await notifications(a)).find((item: any) => item.type === "TEAM_FULL" && item.post?.id === teamId);
  check("the author is told the team is full", fullNote?.actor?.id === b.id, fullNote);
  check("...and the post says when it will be removed", !!filled.json?.data?.post?.autoDeleteAt);

  // Warning sent, then a member leaves: the removal must be cancelled.
  await db.query(`UPDATE posts SET "autoDeleteWarnAt" = now() - interval '1 second' WHERE id = $1`, [teamId]);
  check("the author is warned before the removal", await waitFor(async () => (await notificationCount(db, teamId, "POST_EXPIRING")) === 1, 8000));
  const leave = await call("DELETE", `/posts/${teamId}/participation`, { token: b.token });
  check("a member can leave the team (200)", leave.status === 200, leave.json);
  const reopened = (await db.query(`SELECT status, "fullAt", "autoDeleteAt", "autoDeleteWarnAt", "autoDeleteWarnedAt", "participantCount" FROM posts WHERE id = $1`, [teamId])).rows[0];
  check("leaving a full team reopens it and cancels the removal", reopened.status === "OPEN" && reopened.fullAt === null && reopened.autoDeleteAt === null && reopened.autoDeleteWarnAt === null && reopened.autoDeleteWarnedAt === null && reopened.participantCount === 0, reopened);
  check("...the member's request becomes WITHDRAWN", (await db.query(`SELECT status FROM join_requests WHERE "postId" = $1 AND "applicantId" = $2`, [teamId, b.id])).rows[0]?.status === "WITHDRAWN");
  await sleep(2500);
  check("...and the sweeper leaves the post alone", (await call("GET", `/posts/${teamId}`, { token: f.token })).status === 200);
  const leaveAgain = await call("DELETE", `/posts/${teamId}/participation`, { token: b.token });
  check("leaving twice is harmless", leaveAgain.status === 200, leaveAgain.json);

  const refilled = await fill(c);
  check("filling it again starts a fresh timer", refilled.json?.data?.post?.status === "CLOSED" && (await db.query(`SELECT "autoDeleteAt" FROM posts WHERE id = $1`, [teamId])).rows[0].autoDeleteAt !== null, refilled.json);
  check("...with the warning re-armed", (await db.query(`SELECT "autoDeleteWarnedAt" FROM posts WHERE id = $1`, [teamId])).rows[0].autoDeleteWarnedAt === null);
  await db.query(`UPDATE posts SET "autoDeleteWarnAt" = now() - interval '2 seconds', "autoDeleteAt" = now() - interval '1 second' WHERE id = $1`, [teamId]);
  check("still full an hour later: the post is removed", await waitFor(async () => (await call("GET", `/posts/${teamId}`, { token: f.token })).status === 404, 8000));
  check("...and its author is told", await waitFor(async () => (await notificationCount(db, teamId, "POST_EXPIRED")) === 1, 5000));
  const lateLeave = await call("DELETE", `/posts/${teamId}/participation`, { token: c.token });
  check("leaving after the removal is a 404 and does not bring it back", lateLeave.status === 404 && (await db.query(`SELECT "isDeleted" FROM posts WHERE id = $1`, [teamId])).rows[0].isDeleted === true, lateLeave.json);

  const hackathon = await call("POST", "/posts", { token: a.token, body: { type: "HACKATHON", title: `Hack ${stamp}`, eventAt: inMinutes(60 * 24 * 3), mode: "ONLINE", currentMembers: 2, teamSizeCap: 3 } });
  const hackId = hackathon.json?.data?.id;
  await call("POST", `/posts/${hackId}/join-requests`, { token: d.token, body: { message: "hi", skills: [] } });
  const hackRequest = (await call("GET", `/posts/${hackId}/join-requests`, { token: a.token })).json?.data?.[0];
  await call("POST", `/join-requests/${hackRequest?.id}/accept`, { token: a.token });
  check("a hackathon team that fills starts the same timer", (await db.query(`SELECT "autoDeleteAt" FROM posts WHERE id = $1`, [hackId])).rows[0].autoDeleteAt !== null);
  await call("DELETE", `/posts/${hackId}/participation`, { token: d.token });
  check("...and a member leaving cancels it", (await db.query(`SELECT status, "autoDeleteAt" FROM posts WHERE id = $1`, [hackId])).rows[0].autoDeleteAt === null);

  // ===================================================================== profile rules
  console.log("\nprofile: date of birth, bio, graduation year");
  const fresh = await signUp("dob");
  const noDob = await call("PUT", "/users/me/profile", {
    token: fresh.token,
    body: { role: "STUDENT", fullName: `Dob ${stamp}`, gender: "MALE", departmentId: a.user.department.id, branchId: a.user.branch?.id ?? null },
  });
  check("student registration without a date of birth is refused (400)", noDob.status === 400 && /date of birth/i.test(noDob.json?.error?.message ?? ""), noDob.json);
  const withDob = await register(call, fresh, `Dob ${stamp}`);
  check("...and accepted with one", withDob?.dateOfBirth === "2004-05-01" && withDob?.needsDateOfBirth === false, withDob);
  await db.query(`UPDATE users SET "dateOfBirth" = NULL WHERE id = $1`, [fresh.id]);
  const me = await call("GET", "/auth/me", { token: fresh.token });
  check("an existing student without one is prompted (needsDateOfBirth), not locked out", me.status === 200 && me.json?.data?.user?.needsDateOfBirth === true && me.json?.data?.user?.profileComplete === true, me.json?.data?.user);
  check("...and can still read the feed", (await call("GET", "/posts?section=UNILIFE", { token: fresh.token })).status === 200);
  const editNoDob = await call("PUT", "/users/me/profile", {
    token: fresh.token,
    body: { fullName: `Dob ${stamp}`, gender: "MALE", departmentId: a.user.department.id, branchId: a.user.branch?.id ?? null },
  });
  check("...but their next profile save must include it (400)", editNoDob.status === 400, editNoDob.json);
  const clearDob = await call("PUT", "/users/me/profile", {
    token: a.token,
    body: { fullName: a.user.fullName, gender: "MALE", departmentId: a.user.department.id, branchId: a.user.branch?.id ?? null, dateOfBirth: null },
  });
  check("a student cannot clear their date of birth (400)", clearDob.status === 400, clearDob.json);

  const faculty = await signUp("fac", FACULTY_DOMAIN);
  const facultyUser = await register(call, faculty, `Fac ${stamp}`);
  check("faculty may still register without a date of birth", facultyUser?.role === "FACULTY" && facultyUser?.dateOfBirth === null && facultyUser?.needsDateOfBirth === false, facultyUser);

  const bioBody = (bio: string | null) => ({
    token: a.token,
    body: { fullName: a.user.fullName, gender: "MALE", departmentId: a.user.department.id, branchId: a.user.branch?.id ?? null, bio },
  });
  const longBio = await call("PUT", "/users/me/profile", bioBody("x".repeat(201)));
  check("a bio over 200 characters is refused (400)", longBio.status === 400, longBio.json);
  const okBio = await call("PUT", "/users/me/profile", bioBody(`  ${"y".repeat(200)}  `));
  check("a 200-character bio is saved (trimmed)", okBio.status === 200 && okBio.json?.data?.user?.bio === "y".repeat(200), okBio.json?.data?.user?.bio);
  check("the bio shows on the public profile", (await profile(b, a)).json?.data?.user?.bio === "y".repeat(200));
  const clearedBio = await call("PUT", "/users/me/profile", bioBody(""));
  check("an empty bio clears it", clearedBio.json?.data?.user?.bio === null, clearedBio.json?.data?.user);
  const keptBio = await call("PUT", "/users/me/profile", { ...bioBody("kept"), body: { ...bioBody("kept").body } });
  const omitted = await call("PUT", "/users/me/profile", { token: a.token, body: { fullName: a.user.fullName, gender: "MALE", departmentId: a.user.department.id, branchId: a.user.branch?.id ?? null } });
  check("omitting the bio leaves it as it was", keptBio.status === 200 && omitted.json?.data?.user?.bio === "kept", omitted.json?.data?.user?.bio);

  const surfaces = [
    (await call("GET", "/auth/me", { token: a.token })).text,
    (await profile(b, a)).text,
    (await call("GET", `/users/search?q=Conn`, { token: b.token })).text,
  ];
  check("graduationYear is gone from /auth/me, profiles and search", surfaces.every((text) => !text.includes("graduationYear")));
  const legacySignup = await call("POST", "/auth/otp/request", { body: { email: `smoke.student.connold.${stamp}@${STUDENT_DOMAIN}`, graduationYear: 2027 } });
  check("an old client still sending graduationYear at sign-up is not broken", legacySignup.status === 200, legacySignup.json);

  // ====================================================================== raw SQL
  console.log("\ndatabase rules (raw SQL as the privileged role)");
  const [low, high] = [e.id, g.id].sort();
  await refused(db, "a second row for a pair (reverse direction) is refused by the unique pair key", `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now()), (gen_random_uuid(), $2, $1, $3, now())`, [e.id, g.id, `${low}:${high}`]);
  await refused(db, "connecting to yourself is refused", `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", "updatedAt") VALUES (gen_random_uuid(), $1, $1, $1 || ':' || $1, now())`, [e.id]);
  await refused(db, "a non-canonical pair key is refused", `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now())`, [e.id, g.id, `${high}:${low}`]);
  await refused(db, "a cooldown on a request that was not rejected is refused", `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", "cooldownUntil", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now(), now())`, [e.id, g.id, `${low}:${high}`]);
  await accepted(db, "control: a valid pending request is accepted", `INSERT INTO connections (id, "requesterId", "receiverId", "pairKey", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now())`, [e.id, g.id, `${low}:${high}`]);
  await refused(db, "a notification about nothing (no post, no connection) is refused", `INSERT INTO notifications (id, "recipientId", type) VALUES (gen_random_uuid(), $1, 'ANNOUNCEMENT')`, [e.id]);
  await refused(db, "expiresAt on a plain post is refused", `UPDATE posts SET "expiresAt" = now() WHERE id = $1`, [aPostId]);
  await accepted(db, "control: expiresAt on a poll is accepted", `UPDATE posts SET "expiresAt" = now() + interval '1 day' WHERE id = $1`, [forever.json?.data?.id]);
  await refused(db, "a removal warning after the removal is refused", `UPDATE posts SET "autoDeleteAt" = now(), "autoDeleteWarnAt" = now() + interval '1 hour' WHERE id = $1`, [aPostId]);
  await refused(db, "a bio over 200 characters is refused", `UPDATE users SET bio = repeat('z', 201) WHERE id = $1`, [a.id]);
  await accepted(db, "control: a 200-character bio is accepted", `UPDATE users SET bio = repeat('z', 200) WHERE id = $1`, [a.id]);
  await refused(db, "anon cannot read connections (RLS)", `SET LOCAL ROLE anon; SELECT * FROM connections`);
}

async function main() {
  console.log(`Connections + expiry smoke test (API on :${PORT}, photo upload off, sweeper every 1 s)`);

  const api: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
      EXPIRY_SWEEP_INTERVAL_MS: "1000",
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

  if (/Unhandled error|INTERNAL_ERROR|"status":500|Expiry sweep failed/.test(log)) {
    failed += 1;
    console.error("  FAIL  the API logged an internal error during the run:\n" + log.split("\n").filter((l) => /error|failed/i.test(l)).slice(0, 10).join("\n"));
  } else {
    passed += 1;
    console.log("  PASS  no internal errors in the API log");
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  console.log("Run `npm run db:clean-test` to remove the accounts and posts this created.");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nConnections smoke test crashed:", error);
  process.exit(1);
});
