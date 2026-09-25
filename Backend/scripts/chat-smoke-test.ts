/**
 * End-to-end test of chat against a RUNNING server and the real database.
 *   npm run dev              (terminal 1)
 *   npm run smoke:chat       (terminal 2)
 *   npm run db:clean-test    (afterwards - removes the accounts this creates)
 *
 * Covers message requests (send / duplicate / accept / reject / cooldown / races), 1-to-1
 * and group messaging, realtime delivery over the WebSocket, user search, and the security
 * rules - both through the API and by attacking the database directly with SQL.
 */
import "dotenv/config";
import { Client } from "pg";
import { createLegacyOutsider, register } from "./smoke-kit";

const BASE = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const API = `${BASE}${PREFIX}`;
const WS_URL = `${BASE.replace(/^http/, "ws")}${PREFIX}/realtime`;

const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
const stamp = Date.now();
// A token unique to this run, so searches cannot match leftovers from earlier runs.
const tag = `Zq${stamp.toString(36)}`;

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

interface TestUser {
  id: string;
  token: string;
  email: string;
  name: string;
}

/** Signs up and completes registration, like a real member who is searchable and messageable. */
async function signUp(label: string, name: string): Promise<TestUser> {
  const email = `smoke.student.chat${label}.${stamp}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", {
    body: { email, code: requested.json?.data?.devCode },
  });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  const token = verified.json.data.tokens.accessToken;
  await register(call, { token, user: verified.json.data.user }, name);
  return { id: verified.json.data.user.id, token, email, name };
}

/** Sign-up rejects non-university domains, so an unverified account can only be a legacy one. */
async function legacyOutsider(name: string): Promise<TestUser> {
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  try {
    return await createLegacyOutsider(db, `smoke.outsider.chato.${stamp}@gmail.com`, name);
  } finally {
    await db.end();
  }
}

/** A realtime listener that records every event it receives. */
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

  /** Waits for an event matching the predicate (already received or arriving later). */
  async waitFor(predicate: (event: any) => boolean, timeoutMs = 6000): Promise<any | null> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = this.events.find(predicate);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return null;
  }

  close() {
    this.socket.close();
  }
}

async function expectDbRejects(db: Client, label: string, sql: string, params: unknown[]) {
  try {
    await db.query(sql, params);
    check(label, false, "statement succeeded");
  } catch (error) {
    check(label, true);
    console.log(`        (${(error as Error).message.split("\n")[0]})`);
  }
}

async function main() {
  console.log(`Chat smoke testing ${API}\n`);

  console.log("setup: five accounts");
  const a = await signUp("a", `Aarav ${tag}`);
  const b = await signUp("b", `Bhavya ${tag}`);
  const c = await signUp("c", `Chirag ${tag}`);
  const d = await signUp("d", `Diya ${tag}`);
  const outsider = await legacyOutsider(`Omar ${tag}`);
  check("four verified members and one unverified outsider created", Boolean(a.id && outsider.id));

  const listenA = new Listener(a.token);
  const listenB = new Listener(b.token);
  const listenC = new Listener(c.token);
  await Promise.all([listenA.ready, listenB.ready, listenC.ready]);
  check("realtime sockets authenticated for A, B and C", true);

  // ------------------------------------------------------------------------ search
  console.log("\nuser search");
  const noAuth = await call("GET", `/users/search?q=${tag}`);
  check("search requires a token (401)", noAuth.status === 401);

  const search = await call("GET", `/users/search?q=${encodeURIComponent(`bhavya ${tag}`)}`, { token: a.token });
  check("search by name finds B", search.json?.data?.some((u: any) => u.id === b.id), search.json);
  check("search results never include email", search.json?.data?.every((u: any) => !("email" in u)));

  const tagSearch = await call("GET", `/users/search?q=${tag}`, { token: a.token });
  const tagIds: string[] = (tagSearch.json?.data ?? []).map((u: any) => u.id);
  check("search excludes the caller", !tagIds.includes(a.id));
  check("search excludes unverified accounts", !tagIds.includes(outsider.id));
  check("search returns the other verified members", [b.id, c.id, d.id].every((id) => tagIds.includes(id)));

  const tooShort = await call("GET", "/users/search?q=a", { token: a.token });
  check("a 1-character query is rejected (400)", tooShort.status === 400);

  const wildcard = await call("GET", `/users/search?q=${encodeURIComponent("%%")}`, { token: a.token });
  check("LIKE wildcards cannot match everyone", wildcard.status === 200 && wildcard.json?.data?.length === 0);

  const byDept = await call("GET", "/users/search?q=SRM&limit=5", { token: a.token });
  check("search by university returns capped results", byDept.status === 200 && byDept.json?.data?.length <= 5);

  // ------------------------------------------------------------------- profiles
  console.log("\nprofiles");
  const profileB = await call("GET", `/users/${b.id}`, { token: a.token });
  check("A can open B's profile", profileB.status === 200, profileB.json);
  check("relationship starts as none", profileB.json?.data?.relationship?.status === "none");
  check("A can message B", profileB.json?.data?.canMessage === true);
  check("profile hides email", !("email" in (profileB.json?.data?.user ?? {})));

  const self = await call("GET", `/users/${a.id}`, { token: a.token });
  check("own profile reports relationship self", self.json?.data?.relationship?.status === "self");

  const outsiderProfile = await call("GET", `/users/${outsider.id}`, { token: a.token });
  check("unverified user cannot be messaged", outsiderProfile.json?.data?.canMessage === false);

  // --------------------------------------------------------- message requests
  console.log("\nmessage requests");
  const toSelf = await call("POST", "/message-requests", { token: a.token, body: { receiverId: a.id, message: "me" } });
  check("messaging yourself is rejected (400)", toSelf.status === 400, toSelf.json);

  const toOutsider = await call("POST", "/message-requests", {
    token: a.token,
    body: { receiverId: outsider.id, message: "hi" },
  });
  check("messaging an unverified user is rejected (403)", toOutsider.status === 403, toOutsider.json);

  const fromOutsider = await call("POST", "/message-requests", {
    token: outsider.token,
    body: { receiverId: a.id, message: "hi" },
  });
  check("an unverified user cannot send requests (403)", fromOutsider.status === 403);

  const sent = await call("POST", "/message-requests", {
    token: a.token,
    body: { receiverId: b.id, message: "Hi Bhavya, want to pair on the DSA sheet?" },
  });
  check("A -> B request created (201)", sent.status === 201 && sent.json?.data?.outcome === "request_sent", sent.json);
  const requestId = sent.json?.data?.request?.id as string;

  const pushed = await listenB.waitFor((e) => e.type === "request.created" && e.request?.id === requestId);
  check("B receives the request in realtime", Boolean(pushed));

  const again = await call("POST", "/message-requests", {
    token: a.token,
    body: { receiverId: b.id, message: "hello again" },
  });
  check("sending again does not duplicate (request_pending)", again.json?.data?.outcome === "request_pending", again.json);

  const reverse = await call("POST", "/message-requests", {
    token: b.token,
    body: { receiverId: a.id, message: "hey" },
  });
  check(
    "B asking A back surfaces the incoming request instead",
    reverse.json?.data?.outcome === "incoming_request" && reverse.json?.data?.request?.id === requestId,
    reverse.json,
  );

  const aSeesB = await call("GET", `/users/${b.id}`, { token: a.token });
  check("sender's profile view shows request_sent", aSeesB.json?.data?.relationship?.status === "request_sent");
  const bSeesA = await call("GET", `/users/${a.id}`, { token: b.token });
  check(
    "recipient's profile view shows request_received with the message",
    bSeesA.json?.data?.relationship?.status === "request_received" &&
      bSeesA.json?.data?.relationship?.request?.initialMessage?.startsWith("Hi Bhavya"),
  );

  const incoming = await call("GET", "/message-requests?box=incoming", { token: b.token });
  check("B's incoming list contains the request", incoming.json?.data?.some((r: any) => r.id === requestId));
  const outgoing = await call("GET", "/message-requests?box=outgoing", { token: a.token });
  check("A's outgoing list contains the request", outgoing.json?.data?.some((r: any) => r.id === requestId));

  const cAccepts = await call("POST", `/message-requests/${requestId}/accept`, { token: c.token });
  check("C cannot accept a request addressed to B (404)", cAccepts.status === 404, cAccepts.json);
  const cRejects = await call("POST", `/message-requests/${requestId}/reject`, { token: c.token });
  check("C cannot reject it either (404)", cRejects.status === 404);
  const aAccepts = await call("POST", `/message-requests/${requestId}/accept`, { token: a.token });
  check("the sender cannot accept their own request (404)", aAccepts.status === 404);

  const accepted = await call("POST", `/message-requests/${requestId}/accept`, { token: b.token });
  check("B accepts (200)", accepted.status === 200, accepted.json);
  const directId = accepted.json?.data?.conversationId as string;
  check("accepting returns a conversation id", Boolean(directId));

  const acceptEvent = await listenA.waitFor(
    (e) => e.type === "request.updated" && e.requestId === requestId && e.status === "ACCEPTED",
  );
  check("A is told in realtime that B accepted", acceptEvent?.conversationId === directId);

  const acceptTwice = await call("POST", `/message-requests/${requestId}/accept`, { token: b.token });
  check("accepting twice is a conflict (409)", acceptTwice.status === 409);

  const afterAccept = await call("GET", "/message-requests?box=incoming", { token: b.token });
  check("accepted request left the pending list", !afterAccept.json?.data?.some((r: any) => r.id === requestId));

  // ---------------------------------------------------------- 1-to-1 messaging
  console.log("\n1-to-1 messaging");
  const existing = await call("POST", "/message-requests", {
    token: a.token,
    body: { receiverId: b.id, message: "one more" },
  });
  check(
    "messaging B again opens the existing conversation",
    existing.json?.data?.outcome === "conversation_exists" && existing.json?.data?.conversationId === directId,
    existing.json,
  );
  const reverseExisting = await call("POST", "/message-requests", {
    token: b.token,
    body: { receiverId: a.id, message: "one more" },
  });
  check("...from either side", reverseExisting.json?.data?.conversationId === directId);

  const aProfileNow = await call("GET", `/users/${b.id}`, { token: a.token });
  check(
    "profile relationship is now conversation",
    aProfileNow.json?.data?.relationship?.status === "conversation" &&
      aProfileNow.json?.data?.relationship?.conversationId === directId,
  );

  const inboxA = await call("GET", "/conversations", { token: a.token });
  const rowA = inboxA.json?.data?.find((row: any) => row.id === directId);
  check("the direct chat is in A's inbox", Boolean(rowA), inboxA.json);
  check("inbox row shows B as the other user", rowA?.otherUser?.id === b.id && rowA?.type === "DIRECT");
  check("the opening message is the last message", rowA?.lastMessage?.content?.startsWith("Hi Bhavya"));

  const fromB = await call("POST", `/conversations/${directId}/messages`, {
    token: b.token,
    body: { content: "Sure! Tomorrow 5pm?", clientId: "client-b-1" },
  });
  check("B sends a message (201)", fromB.status === 201, fromB.json);
  check("the client id is echoed for optimistic reconciliation", fromB.json?.clientId === "client-b-1");

  const gotB = await listenA.waitFor((e) => e.type === "message.created" && e.message?.id === fromB.json?.data?.id);
  check("A receives B's message in realtime", Boolean(gotB));
  check("the realtime event carries the sender", gotB?.message?.sender?.id === b.id);

  const impersonate = await call("POST", `/conversations/${directId}/messages`, {
    token: a.token,
    body: { content: "Works for me", senderId: b.id },
  });
  check(
    "a forged senderId is ignored - the sender is the token's owner",
    impersonate.status === 201 && impersonate.json?.data?.sender?.id === a.id,
    impersonate.json,
  );

  const gotA = await listenB.waitFor((e) => e.type === "message.created" && e.message?.id === impersonate.json?.data?.id);
  check("B receives A's reply in realtime", Boolean(gotA));

  const blank = await call("POST", `/conversations/${directId}/messages`, { token: a.token, body: { content: "   " } });
  check("a blank message is rejected (400)", blank.status === 400);

  const history = await call("GET", `/conversations/${directId}/messages`, { token: a.token });
  const contents: string[] = (history.json?.data ?? []).map((m: any) => m.content).reverse();
  check(
    "history is complete and chronological",
    contents.length === 3 &&
      contents[0]!.startsWith("Hi Bhavya") &&
      contents[1] === "Sure! Tomorrow 5pm?" &&
      contents[2] === "Works for me",
    contents,
  );
  check(
    "the opening message is attributed to its original sender",
    history.json?.data?.[2]?.sender?.id === a.id,
  );

  const inboxB = await call("GET", "/conversations", { token: b.token });
  const rowB = inboxB.json?.data?.find((row: any) => row.id === directId);
  check("B has one unread message (A's reply)", rowB?.unreadCount === 1, rowB);
  await call("POST", `/conversations/${directId}/read`, { token: b.token });
  const inboxB2 = await call("GET", "/conversations", { token: b.token });
  check(
    "marking read clears the unread count",
    inboxB2.json?.data?.find((row: any) => row.id === directId)?.unreadCount === 0,
  );

  for (let i = 0; i < 5; i += 1) {
    await call("POST", `/conversations/${directId}/messages`, { token: a.token, body: { content: `page filler ${i}` } });
  }
  const page1 = await call("GET", `/conversations/${directId}/messages?limit=3`, { token: a.token });
  const page2 = await call(
    "GET",
    `/conversations/${directId}/messages?limit=3&cursor=${encodeURIComponent(page1.json?.pagination?.nextCursor)}`,
    { token: a.token },
  );
  const page1Ids = new Set((page1.json?.data ?? []).map((m: any) => m.id));
  check(
    "message pagination walks back without overlap",
    page1.json?.data?.length === 3 &&
      page2.json?.data?.length === 3 &&
      !page2.json.data.some((m: any) => page1Ids.has(m.id)),
  );

  // ---------------------------------------------------------------- security
  console.log("\nsecurity: outsiders to a conversation");
  const cReads = await call("GET", `/conversations/${directId}`, { token: c.token });
  check("C cannot open A and B's conversation (404)", cReads.status === 404);
  const cHistory = await call("GET", `/conversations/${directId}/messages`, { token: c.token });
  check("C cannot read its messages (404)", cHistory.status === 404);
  const cWrites = await call("POST", `/conversations/${directId}/messages`, {
    token: c.token,
    body: { content: "let me in" },
  });
  check("C cannot post into it (404)", cWrites.status === 404);
  const cMarks = await call("POST", `/conversations/${directId}/read`, { token: c.token });
  check("C cannot touch its read state (404)", cMarks.status === 404);
  const cLeaves = await call("DELETE", `/conversations/${directId}/members/me`, { token: c.token });
  check("C cannot 'leave' a conversation they are not in (404)", cLeaves.status === 404);
  const aLeavesDirect = await call("DELETE", `/conversations/${directId}/members/me`, { token: a.token });
  check("a direct conversation cannot be left (400)", aLeavesDirect.status === 400);
  const unknown = await call("GET", "/conversations/00000000-0000-4000-8000-000000000000", { token: c.token });
  check("an unknown id looks the same as a forbidden one (404)", unknown.status === 404);
  const cInbox = await call("GET", "/conversations", { token: c.token });
  check("C's inbox does not list it", !cInbox.json?.data?.some((row: any) => row.id === directId));
  check(
    "C's socket never saw A and B's messages",
    !listenC.events.some((e) => e.type === "message.created" && e.conversationId === directId),
  );

  console.log("\nsecurity: the database itself (as the privileged API role)");
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  await expectDbRejects(
    db,
    "a non-member cannot be written as a message sender",
    `INSERT INTO messages (id, "conversationId", "senderId", content) VALUES (gen_random_uuid(), $1, $2, 'sql injection')`,
    [directId, c.id],
  );
  await expectDbRejects(
    db,
    "a third user cannot be added to a direct conversation",
    `INSERT INTO conversation_members ("conversationId", "userId") VALUES ($1, $2)`,
    [directId, c.id],
  );
  const directKey = [a.id, b.id].sort().join(":");
  await expectDbRejects(
    db,
    "a second direct conversation for the same pair is impossible",
    `INSERT INTO conversations (id, type, "directKey", "updatedAt") VALUES (gen_random_uuid(), 'DIRECT', $1, now())`,
    [directKey],
  );
  await expectDbRejects(
    db,
    "a second request row for the same pair is impossible",
    `INSERT INTO message_requests (id, "senderId", "receiverId", "pairKey", "initialMessage", "updatedAt")
     VALUES (gen_random_uuid(), $2, $1, $3, 'dup', now())`,
    [a.id, b.id, directKey],
  );
  await expectDbRejects(
    db,
    "a self-addressed request is impossible",
    `INSERT INTO message_requests (id, "senderId", "receiverId", "pairKey", "initialMessage", "updatedAt")
     VALUES (gen_random_uuid(), $1::uuid, $1::uuid, $1::text || ':' || $1::text, 'me', now())`,
    [c.id],
  );

  // ------------------------------------------------------ rejection + cooldown
  console.log("\nrejection");
  const cToD = await call("POST", "/message-requests", { token: c.token, body: { receiverId: d.id, message: "Hi Diya" } });
  const cToDId = cToD.json?.data?.request?.id as string;
  check("C -> D request created", cToD.json?.data?.outcome === "request_sent");
  const dRejects = await call("POST", `/message-requests/${cToDId}/reject`, { token: d.token });
  check("D rejects (200)", dRejects.status === 200, dRejects.json);
  const cRejectedEvent = await listenC.waitFor(
    (e) => e.type === "request.updated" && e.requestId === cToDId && e.status === "REJECTED",
  );
  check("C is told in realtime", Boolean(cRejectedEvent));
  const dIncoming = await call("GET", "/message-requests?box=incoming", { token: d.token });
  check("the rejected request left D's pending list", !dIncoming.json?.data?.some((r: any) => r.id === cToDId));
  const retry = await call("POST", "/message-requests", { token: c.token, body: { receiverId: d.id, message: "pls" } });
  check("C cannot immediately re-send (409 with retryAfter)", retry.status === 409 && Boolean(retry.json?.error?.details?.retryAfter), retry.json);
  const cSeesD = await call("GET", `/users/${d.id}`, { token: c.token });
  check("C's profile view says declined", cSeesD.json?.data?.relationship?.status === "request_declined");
  const dToC = await call("POST", "/message-requests", { token: d.token, body: { receiverId: c.id, message: "Changed my mind" } });
  check("D (who declined) can still reach out to C", dToC.json?.data?.outcome === "request_sent", dToC.json);
  const pairRows = await db.query(`SELECT count(*)::int AS n FROM message_requests WHERE "pairKey" = $1`, [
    [c.id, d.id].sort().join(":"),
  ]);
  check("still exactly one request row for the pair", pairRows.rows[0].n === 1);

  // ------------------------------------------------------------------- races
  console.log("\nconcurrency");
  const burst = await Promise.all(
    Array.from({ length: 5 }, () =>
      call("POST", "/message-requests", { token: a.token, body: { receiverId: d.id, message: "race" } }),
    ),
  );
  const outcomes = burst.map((r) => r.json?.data?.outcome);
  check(
    "5 simultaneous requests -> exactly one created",
    outcomes.filter((o) => o === "request_sent").length === 1 &&
      outcomes.filter((o) => o === "request_pending").length === 4,
    outcomes,
  );
  const raceRequestId = burst.find((r) => r.json?.data?.outcome === "request_sent")?.json?.data?.request?.id;
  const acceptBurst = await Promise.all(
    Array.from({ length: 3 }, () => call("POST", `/message-requests/${raceRequestId}/accept`, { token: d.token })),
  );
  const acceptCodes = acceptBurst.map((r) => r.status).sort();
  check("3 simultaneous accepts -> exactly one succeeds", acceptCodes.join(",") === "200,409,409", acceptCodes);
  const adConversations = await db.query(`SELECT count(*)::int AS n FROM conversations WHERE "directKey" = $1`, [
    [a.id, d.id].sort().join(":"),
  ]);
  check("...and exactly one conversation exists", adConversations.rows[0].n === 1);

  // -------------------------------------------------------------------- groups
  console.log("\ngroup chat");
  const tooSmall = await call("POST", "/conversations/groups", { token: a.token, body: { name: "Solo", memberIds: [b.id] } });
  check("a group needs at least 2 others (400)", tooSmall.status === 400);
  const withOutsider = await call("POST", "/conversations/groups", {
    token: a.token,
    body: { name: "Mixed", memberIds: [b.id, outsider.id] },
  });
  check("unverified users cannot be added (400)", withOutsider.status === 400, withOutsider.json);
  const outsiderCreates = await call("POST", "/conversations/groups", {
    token: outsider.token,
    body: { name: "Nope", memberIds: [a.id, b.id] },
  });
  check("unverified users cannot create groups (403)", outsiderCreates.status === 403);

  const group = await call("POST", "/conversations/groups", {
    token: a.token,
    body: { name: `DSA Circle ${tag}`, memberIds: [b.id, c.id, c.id] },
  });
  check("A creates a group with B and C (201)", group.status === 201, group.json);
  const groupId = group.json?.data?.id as string;
  check("the group has 3 members (duplicates ignored)", group.json?.data?.members?.length === 3);
  check("A is the owner", group.json?.data?.myRole === "OWNER");

  const groupEvent = await listenC.waitFor((e) => e.type === "conversation.updated" && e.conversationId === groupId);
  check("C is told about the new group in realtime", Boolean(groupEvent));

  const inboxC = await call("GET", "/conversations", { token: c.token });
  const groupRow = inboxC.json?.data?.find((row: any) => row.id === groupId);
  check("the group is in C's inbox", groupRow?.type === "GROUP" && groupRow?.name === `DSA Circle ${tag}`);
  check("an empty group lists no last message", groupRow?.lastMessage === null);

  const cPosts = await call("POST", `/conversations/${groupId}/messages`, {
    token: c.token,
    body: { content: "Hello group!" },
  });
  check("C posts in the group (201)", cPosts.status === 201);
  const [toA, toB] = await Promise.all([
    listenA.waitFor((e) => e.type === "message.created" && e.message?.id === cPosts.json?.data?.id),
    listenB.waitFor((e) => e.type === "message.created" && e.message?.id === cPosts.json?.data?.id),
  ]);
  check("A and B both receive it in realtime", Boolean(toA && toB));
  check("the event identifies C as the sender", toA?.message?.sender?.fullName === c.name);

  const dReadsGroup = await call("GET", `/conversations/${groupId}/messages`, { token: d.token });
  check("D (not a member) cannot read the group (404)", dReadsGroup.status === 404);

  const bInbox = await call("GET", "/conversations", { token: b.token });
  const bGroup = bInbox.json?.data?.find((row: any) => row.id === groupId);
  check("B's inbox shows the group with 1 unread", bGroup?.unreadCount === 1 && bGroup?.lastMessage?.senderName === c.name);

  const bAdds = await call("POST", `/conversations/${groupId}/members`, { token: b.token, body: { userIds: [d.id] } });
  check("a non-owner cannot add members (403)", bAdds.status === 403);
  const aAdds = await call("POST", `/conversations/${groupId}/members`, { token: a.token, body: { userIds: [d.id] } });
  check("the owner adds D (200)", aAdds.status === 200 && aAdds.json?.data?.members?.length === 4, aAdds.json);
  const dReadsNow = await call("GET", `/conversations/${groupId}/messages`, { token: d.token });
  check("D can now read the group history", dReadsNow.status === 200 && dReadsNow.json?.data?.length === 1);

  const dLeaves = await call("DELETE", `/conversations/${groupId}/members/me`, { token: d.token });
  check("D leaves the group (200)", dLeaves.status === 200);
  const aLeaves = await call("DELETE", `/conversations/${groupId}/members/me`, { token: a.token });
  check("the owner A leaves (200)", aLeaves.status === 200);
  const removedEvent = await listenA.waitFor((e) => e.type === "conversation.removed" && e.conversationId === groupId);
  check("A's devices are told the group is gone", Boolean(removedEvent));
  const afterLeave = await call("GET", `/conversations/${groupId}`, { token: b.token });
  const owner = afterLeave.json?.data?.members?.find((m: any) => m.role === "OWNER");
  check("ownership passed to the longest-standing member (B)", owner?.user?.id === b.id, afterLeave.json?.data?.members);
  const aLocked = await call("GET", `/conversations/${groupId}/messages`, { token: a.token });
  check("A can no longer read the group (404)", aLocked.status === 404);

  // --------------------------------------------------------------- persistence
  console.log("\npersistence across sessions");
  const relogin = await call("POST", "/auth/otp/request", { body: { email: a.email } });
  const fresh = await call("POST", "/auth/otp/verify", { body: { email: a.email, code: relogin.json?.data?.devCode } });
  const freshToken = fresh.json?.data?.tokens?.accessToken as string;
  const persisted = await call("GET", `/conversations/${directId}/messages?limit=100`, { token: freshToken });
  check("a brand-new session reads the full history back", persisted.json?.data?.length === 8, persisted.json?.data?.length);

  await db.end();
  [listenA, listenB, listenC].forEach((listener) => listener.close());

  console.log(`\n${passed} passed, ${failed} failed`);
  console.log("Run `npm run db:clean-test` to remove the accounts this created.");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nChat smoke test crashed:", error);
  process.exit(1);
});
