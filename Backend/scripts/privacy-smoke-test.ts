/**
 * End-to-end test of the 13 Oct 2026 legal / privacy / push work:
 *   consent (recorded at sign-in, versions checked, age confirmation, re-prompt, append-only),
 *   the 18+ date of birth rule, account deletion requests (re-authentication code that can never
 *   sign anyone in, one open request per user - also under races and by raw SQL, cancel, the
 *   admin approve / reject / complete flow and what completing does to the account), push tokens
 *   (validation, moving between accounts, removal, logout-all), notification preferences, and the
 *   push messages derived from realtime events (likes, message requests, test push), checked
 *   against a local stand-in for Expo's push API.
 *
 *   npm run smoke:privacy     (needs nothing running; afterwards: npm run db:clean-test)
 *
 * Starts its own API instance on :4600 (photo upload off, console email) pointed at a stand-in
 * push service on :4699.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import http from "node:http";
import { Client } from "pg";
import { ADMIN_EMAILS } from "../src/config/admin";
import { signAccessToken } from "../src/lib/jwt";
import { register } from "./smoke-kit";

const PORT = 4600;
const PUSH_PORT = 4699;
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs: number): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return true;
    await sleep(200);
  }
  return predicate();
}

async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any; text: string; headers: Headers }> {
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
  return { status: response.status, json, text, headers: response.headers };
}

// ------------------------------------------------------------- Expo push API stand-in
interface PushCall {
  to: string;
  title: string;
  body: string;
  data: any;
  channelId: string;
}
const pushed: PushCall[] = [];
/** Tokens the stand-in answers DeviceNotRegistered for. */
const deadTokens = new Set<string>();

const pushServer = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    const messages = JSON.parse(raw) as PushCall[];
    pushed.push(...messages);
    const data = messages.map((m) =>
      deadTokens.has(m.to)
        ? { status: "error", message: "not registered", details: { error: "DeviceNotRegistered" } }
        : { status: "ok", id: `ticket-${Math.random()}` },
    );
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ data }));
  });
});

const pushesTo = (token: string) => pushed.filter((p) => p.to === token);

// ------------------------------------------------------------------------ accounts
interface Account {
  id: string;
  token: string;
  email: string;
  user: any;
}

const CURRENT = { termsVersion: "1.0", privacyVersion: "1.0", ageConfirmed: true };

async function signUp(label: string, consent?: unknown): Promise<Account> {
  const email = `smoke.student.priv${label}.${stamp}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", {
    body: { email, code: requested.json?.data?.devCode, ...(consent ? { consent } : {}) },
  });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  return { id: verified.json.data.user.id, token: verified.json.data.tokens.accessToken, email, user: verified.json.data.user };
}

async function member(label: string): Promise<Account> {
  const account = await signUp(label, CURRENT);
  account.user = await register(call, account, `Priv ${label} ${stamp}`);
  return account;
}

function token(n: number) {
  return `ExponentPushToken[smoke-${stamp}-${n}-xxxxxxxxxx]`;
}

async function refused(db: Client, label: string, sql: string, params: unknown[] = []) {
  try {
    await db.query("BEGIN");
    await db.query(sql, params);
    check(label, false, "statement was accepted");
  } catch {
    check(label, true);
  } finally {
    await db.query("ROLLBACK");
  }
}

async function run(db: Client) {
  // ------------------------------------------------------------------- consent
  console.log("\nConsent");
  const config = await call("GET", "/auth/config");
  check("/auth/config publishes the legal versions and minimum age", config.json?.data?.legal?.termsVersion === "1.0" && config.json?.data?.legal?.minimumAge === 18, config.json?.data?.legal);

  const noConsent = await signUp("noconsent");
  check("sign-in without consent (old build) works and asks for consent", noConsent.user.consent?.required === true && noConsent.user.consent?.accepted === null, noConsent.user.consent);

  const stale = await signUp("stale", { termsVersion: "0.9", privacyVersion: "1.0", ageConfirmed: true });
  check("a stale version at sign-in does not fail the sign-in, nothing recorded", stale.user.consent?.required === true);

  const consented = await signUp("consent", CURRENT);
  check("consent ticked at sign-in is recorded", consented.user.consent?.required === false && consented.user.consent?.accepted?.termsVersion === "1.0", consented.user.consent);
  const rows1 = await db.query(`SELECT source, "ageConfirmed", "ipAddress" FROM user_consents WHERE "userId" = $1`, [consented.id]);
  check("one SIGNUP row with the age confirmation", rows1.rowCount === 1 && rows1.rows[0].source === "SIGNUP" && rows1.rows[0].ageConfirmed === true);

  // Signing in again with the same versions adds nothing.
  const again = await call("POST", "/auth/otp/request", { body: { email: consented.email } });
  await sleep(10);
  await db.query(`UPDATE otp_codes SET "createdAt" = now() - interval '5 minutes' WHERE email = $1`, [consented.email]);
  const relog = await call("POST", "/auth/otp/request", { body: { email: consented.email } });
  const relogged = await call("POST", "/auth/otp/verify", { body: { email: consented.email, code: relog.json?.data?.devCode ?? again.json?.data?.devCode, consent: CURRENT } });
  const rows2 = await db.query(`SELECT 1 FROM user_consents WHERE "userId" = $1`, [consented.id]);
  check("signing in again with the same versions adds no row", relogged.status === 200 && rows2.rowCount === 1, relogged.json);

  const wrongVersion = await call("POST", "/users/me/consent", { token: noConsent.token, body: { ...CURRENT, privacyVersion: "0.1" } });
  check("consent screen: an outdated version is refused (409 stale_version)", wrongVersion.status === 409 && wrongVersion.json?.error?.details?.reason === "stale_version", wrongVersion.json);
  const noAge = await call("POST", "/users/me/consent", { token: noConsent.token, body: { ...CURRENT, ageConfirmed: false } });
  check("consent screen: no age confirmation is refused (400)", noAge.status === 400, noAge.json);
  const reprompt = await call("POST", "/users/me/consent", { token: noConsent.token, body: CURRENT });
  check("consent screen: accepting returns the user with consent satisfied", reprompt.status === 200 && reprompt.json?.data?.user?.consent?.required === false, reprompt.json);
  const history = await call("GET", "/users/me/consent", { token: noConsent.token });
  check("consent history lists the REPROMPT record", history.json?.data?.history?.[0]?.source === "REPROMPT");
  await refused(db, "raw SQL: consent rows cannot be edited (append-only trigger)", `UPDATE user_consents SET "termsVersion" = '9.9' WHERE "userId" = $1`, [consented.id]);
  check("anonymous calls cannot read consent", (await call("GET", "/users/me/consent")).status === 401);

  // ------------------------------------------------------------------- age rule
  console.log("\nMinimum age 18");
  const young = new Date();
  young.setUTCFullYear(young.getUTCFullYear() - 17);
  const under = await register(call, noConsent, `Priv Young ${stamp}`, { dateOfBirth: young.toISOString().slice(0, 10) }).catch((e: Error) => e);
  check("a 17-year-old date of birth is refused", under instanceof Error && /18/.test(under.message), String(under));
  const adult = new Date();
  adult.setUTCFullYear(adult.getUTCFullYear() - 18);
  adult.setUTCDate(adult.getUTCDate() - 1);
  const ok = await register(call, noConsent, `Priv Adult ${stamp}`, { dateOfBirth: adult.toISOString().slice(0, 10) }).catch((e: Error) => e);
  check("an 18-year-old date of birth is accepted", !(ok instanceof Error), String(ok));

  // ---------------------------------------------------------------- deletion
  console.log("\nAccount deletion requests");
  const alice = await member("alice");
  const bob = await member("bob");

  check("no request at first", (await call("GET", "/users/me/deletion-request", { token: alice.token })).json?.data?.request === null);
  const noCode = await call("POST", "/users/me/deletion-request", { token: alice.token, body: { reason: "x" } });
  check("a request without a code is refused", noCode.status === 400);
  const codeResp = await call("POST", "/users/me/deletion-request/code", { token: alice.token });
  const reauth = codeResp.json?.data?.devCode as string;
  check("a re-authentication code is sent to the account's own email", codeResp.status === 200 && codeResp.json?.data?.email === alice.email && !!reauth, codeResp.json);
  const loginWithReauth = await call("POST", "/auth/otp/verify", { body: { email: alice.email, code: reauth } });
  check("the re-authentication code can never be used to sign in", loginWithReauth.status === 400, loginWithReauth.json);
  const wrong = await call("POST", "/users/me/deletion-request", { token: alice.token, body: { code: reauth === "000000" ? "111111" : "000000" } });
  check("a wrong code is refused with attempts left", wrong.status === 400 && /attempt/.test(wrong.json?.error?.message ?? ""), wrong.json);
  const created = await call("POST", "/users/me/deletion-request", { token: alice.token, body: { code: reauth, reason: "  Testing the flow  " } });
  check("the code creates a PENDING request (201) with the trimmed reason", created.status === 201 && created.json?.data?.request?.status === "PENDING" && created.json?.data?.request?.reason === "Testing the flow", created.json);
  check("it says when it will be processed by", typeof created.json?.data?.request?.processBy === "string");
  const reused = await call("POST", "/users/me/deletion-request", { token: alice.token, body: { code: reauth } });
  check("a duplicate while one is pending is refused (409)", reused.status === 409, reused.json);
  const codeAgain = await call("POST", "/users/me/deletion-request/code", { token: alice.token });
  check("no new code while a request is open (409 request_open)", codeAgain.status === 409 && codeAgain.json?.error?.details?.reason === "request_open");
  await refused(db, "raw SQL: a second PENDING request for the same user is impossible", `INSERT INTO deletion_requests (id, "userId", email, status, "pendingKey", "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'PENDING', $1::text, now())`, [alice.id, alice.email]);
  await refused(db, "raw SQL: a PENDING request without its pending key is impossible", `INSERT INTO deletion_requests (id, "userId", email, status, "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'PENDING', now())`, [bob.id, bob.email]);
  await refused(db, "raw SQL: COMPLETED without processedAt is impossible", `UPDATE deletion_requests SET status = 'COMPLETED', "pendingKey" = NULL WHERE "userId" = $1`, [alice.id]);
  const bobView = await call("GET", "/users/me/deletion-request", { token: bob.token });
  check("another user never sees it (their own is null)", bobView.json?.data?.request === null);
  const ackLogged = await waitFor(() => apiLog.includes("deletion-request"), 5000);
  check("an acknowledgement email was dispatched", ackLogged);

  const cancelled = await call("DELETE", "/users/me/deletion-request", { token: alice.token });
  check("cancel while pending -> CANCELLED (row kept)", cancelled.status === 200 && cancelled.json?.data?.request?.status === "CANCELLED" && !!cancelled.json?.data?.request?.cancelledAt, cancelled.json);
  check("cancelling twice -> 404", (await call("DELETE", "/users/me/deletion-request", { token: alice.token })).status === 404);
  const kept = await db.query(`SELECT count(*)::int AS n FROM deletion_requests WHERE "userId" = $1`, [alice.id]);
  check("nothing is hard-deleted", kept.rows[0].n === 1);

  // Racing submissions: exactly one wins.
  await db.query(`UPDATE otp_codes SET "createdAt" = now() - interval '5 minutes' WHERE email = $1`, [alice.email]);
  const code2 = (await call("POST", "/users/me/deletion-request/code", { token: alice.token })).json?.data?.devCode;
  const race = await Promise.all([1, 2, 3].map(() => call("POST", "/users/me/deletion-request", { token: alice.token, body: { code: code2 } })));
  check("3 racing submissions -> exactly one 201", race.filter((r) => r.status === 201).length === 1, race.map((r) => r.status));
  const pending = await db.query(`SELECT count(*)::int AS n FROM deletion_requests WHERE "userId" = $1 AND status = 'PENDING'`, [alice.id]);
  check("... and exactly one PENDING row", pending.rows[0].n === 1);

  // -------------------------------------------------------------------- admin
  console.log("\nAdmin processing");
  check("a non-admin gets 404 from the admin API", (await call("GET", "/admin/deletion-requests", { token: bob.token })).status === 404);
  const adminEmail = ADMIN_EMAILS[0]!;
  let adminRow = (await db.query(`SELECT id, role, "verificationStatus", "universityId" FROM users WHERE email = $1`, [adminEmail])).rows[0];
  let createdAdmin = false;
  if (!adminRow) {
    adminRow = (
      await db.query(
        `INSERT INTO users (id, email, "fullName", role, "verificationStatus", "universityId", "authProviders", "updatedAt")
         SELECT gen_random_uuid(), $1, 'Smoke Admin', 'STUDENT', 'VERIFIED_STUDENT', "universityId", '{EMAIL}', now() FROM users WHERE id = $2
         RETURNING id, role, "verificationStatus", "universityId"`,
        [adminEmail, alice.id],
      )
    ).rows[0];
    createdAdmin = true;
  }
  const adminToken = signAccessToken({ sub: adminRow.id, email: adminEmail, role: adminRow.role, verificationStatus: adminRow.verificationStatus, universityId: adminRow.universityId });
  try {
    const list = await call("GET", "/admin/deletion-requests?status=PENDING", { token: adminToken });
    const mine = list.json?.data?.find((r: any) => r.userId === alice.id);
    check("the admin lists pending requests with email and reason", list.status === 200 && mine?.email === alice.email && mine?.status === "PENDING", list.json);
    const id = mine.id as string;
    check("reject needs a note (400)", (await call("POST", `/admin/deletion-requests/${id}/reject`, { token: adminToken, body: {} })).status === 400);
    check("complete straight from PENDING is refused (409)", (await call("POST", `/admin/deletion-requests/${id}/complete`, { token: adminToken })).status === 409);
    const approvals = await Promise.all([1, 2, 3].map(() => call("POST", `/admin/deletion-requests/${id}/approve`, { token: adminToken })));
    check("3 racing approvals -> exactly one succeeds", approvals.filter((r) => r.status === 200).length === 1, approvals.map((r) => r.status));
    const approved = approvals.find((r) => r.status === 200)!.json.data;
    check("approved records who and when", approved.status === "APPROVED" && approved.processedBy?.email === adminEmail && !!approved.processedAt);
    check("the user can no longer cancel once approved (404 no pending)", (await call("DELETE", "/users/me/deletion-request", { token: alice.token })).status === 404);
    check("the user sees APPROVED", (await call("GET", "/users/me/deletion-request", { token: alice.token })).json?.data?.request?.status === "APPROVED");
    await call("PUT", "/users/me/push-tokens", { token: alice.token, body: { token: token(90), platform: "ANDROID" } });
    const completed = await call("POST", `/admin/deletion-requests/${id}/complete`, { token: adminToken, body: { notes: "Processed by smoke test" } });
    check("complete -> COMPLETED", completed.status === 200 && completed.json?.data?.status === "COMPLETED", completed.json);
    const aliceRow = (await db.query(`SELECT "isActive" FROM users WHERE id = $1`, [alice.id])).rows[0];
    const aliceTokens = (await db.query(`SELECT count(*)::int AS n FROM push_tokens WHERE "userId" = $1`, [alice.id])).rows[0].n;
    const aliceSessions = (await db.query(`SELECT count(*)::int AS n FROM refresh_tokens WHERE "userId" = $1 AND "revokedAt" IS NULL`, [alice.id])).rows[0].n;
    check("completing deactivates the account, revokes sessions, removes push tokens", aliceRow.isActive === false && aliceTokens === 0 && aliceSessions === 0, { aliceRow, aliceTokens, aliceSessions });
    check("the account's API access ends at once (403)", (await call("GET", "/auth/me", { token: alice.token })).status === 403);
    check("the user row and their content still exist (no hard delete)", (await db.query(`SELECT 1 FROM users WHERE id = $1`, [alice.id])).rowCount === 1);
    check("completing twice -> 409", (await call("POST", `/admin/deletion-requests/${id}/complete`, { token: adminToken })).status === 409);
  } finally {
    if (createdAdmin) await db.query(`DELETE FROM users WHERE id = $1`, [adminRow.id]);
  }

  // -------------------------------------------------------------------- push
  console.log("\nPush tokens, preferences, push messages");
  const carol = await member("carol");
  const dave = await member("dave");

  check("a non-Expo token is refused (400)", (await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: "not-a-token-at-all", platform: "ANDROID" } })).status === 400);
  check("an unknown platform is refused (400)", (await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(1), platform: "WEB" } })).status === 400);
  const prefs0 = await call("GET", "/users/me/notification-preferences", { token: carol.token });
  check("preferences default to everything on", Object.values(prefs0.json?.data?.preferences ?? {}).length === 7 && Object.values(prefs0.json.data.preferences).every(Boolean), prefs0.json);
  const testNoDevice = await call("POST", "/users/me/push/test", { token: carol.token });
  check("test push with no device -> 409 no_device", testNoDevice.status === 409 && testNoDevice.json?.error?.details?.reason === "no_device");

  check("register a device token", (await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(1), platform: "ANDROID", appVersion: "1.0.0" } })).status === 200);
  check("registering again is idempotent", (await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(1), platform: "ANDROID" } })).status === 200);
  check("one row for the token", (await db.query(`SELECT count(*)::int AS n FROM push_tokens WHERE token = $1`, [token(1)])).rows[0].n === 1);
  const seenBefore = (await db.query(`SELECT "lastSeenAt" FROM push_tokens WHERE token = $1`, [token(1)])).rows[0].lastSeenAt;
  const repeat = await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(1), platform: "ANDROID" } });
  const seenAfter = (await db.query(`SELECT "lastSeenAt" FROM push_tokens WHERE token = $1`, [token(1)])).rows[0].lastSeenAt;
  check("an unchanged registration reports changed=false and writes nothing", repeat.json?.data?.changed === false && seenBefore.getTime() === seenAfter.getTime(), repeat.json);
  const rotated = await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(5), platform: "ANDROID", previousToken: token(6) } });
  check("a new token reports changed=true", rotated.status === 200 && rotated.json?.data?.changed === true, rotated.json);
  await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(6), platform: "ANDROID", previousToken: token(5) } });
  check("a rotation replaces the previous token (one row per device)", (await db.query(`SELECT token FROM push_tokens WHERE token = ANY($1)`, [[token(5), token(6)]])).rows.map((r) => r.token).join() === token(6));
  check("previousToken never removes another account's token", (await call("PUT", "/users/me/push-tokens", { token: dave.token, body: { token: token(7), platform: "ANDROID", previousToken: token(6) } })).status === 200 && (await db.query(`SELECT 1 FROM push_tokens WHERE token = $1`, [token(6)])).rowCount === 1);
  const masterOff = await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(6), platform: "ANDROID", notificationsEnabled: false } });
  const prefsOff = (await call("GET", "/users/me/notification-preferences", { token: carol.token })).json?.data?.preferences ?? {};
  check("notificationsEnabled=false on the registration turns every category off", masterOff.status === 200 && Object.values(prefsOff).length === 7 && Object.values(prefsOff).every((v) => v === false), prefsOff);
  await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(6), platform: "ANDROID", notificationsEnabled: true } });
  const prefsOn = (await call("GET", "/users/me/notification-preferences", { token: carol.token })).json?.data?.preferences ?? {};
  check("notificationsEnabled=true turns every category back on", Object.values(prefsOn).every((v) => v === true), prefsOn);
  await call("DELETE", "/users/me/push-tokens", { token: carol.token, body: { token: token(6) } });
  await call("DELETE", "/users/me/push-tokens", { token: dave.token, body: { token: token(7) } });

  const test = await call("POST", "/users/me/push/test", { token: carol.token });
  check("test push reaches the device", test.status === 200 && test.json?.data?.sent === 1 && pushesTo(token(1)).some((p) => p.data?.kind === "test"), test.json);

  // Dave likes Carol's post -> Carol gets a "likes" push that opens the post.
  const post = await call("POST", "/posts", { token: carol.token, body: { type: "POST", content: `Privacy smoke ${stamp}`, category: "GENERAL" } });
  const postId = post.json?.data?.id;
  await call("PUT", `/posts/${postId}/like`, { token: dave.token });
  const liked = await waitFor(() => pushesTo(token(1)).some((p) => p.data?.kind === "post" && p.data?.postId === postId), 5000);
  const likePush = pushesTo(token(1)).find((p) => p.data?.postId === postId);
  check("a like sends the author a push that opens the post", liked && /liked/.test(likePush?.body ?? "") && likePush?.channelId === "activity", likePush);

  const off = await call("PUT", "/users/me/notification-preferences", { token: carol.token, body: { likes: false } });
  check("switching likes off is saved", off.status === 200 && off.json?.data?.preferences?.likes === false && off.json?.data?.preferences?.messages === true);
  check("an empty preferences body is refused (400)", (await call("PUT", "/users/me/notification-preferences", { token: carol.token, body: {} })).status === 400);
  const before = pushesTo(token(1)).length;
  await call("DELETE", `/posts/${postId}/like`, { token: dave.token });
  await call("PUT", `/posts/${postId}/like`, { token: dave.token });
  await sleep(1500);
  check("with likes off no like push is sent", pushesTo(token(1)).length === before);

  // A message request: push without the message text.
  const secret = `secret words ${stamp}`;
  await call("POST", "/message-requests", { token: dave.token, body: { receiverId: carol.id, message: secret } });
  const reqPushed = await waitFor(() => pushesTo(token(1)).some((p) => p.data?.kind === "message-requests"), 5000);
  const reqPush = pushesTo(token(1)).find((p) => p.data?.kind === "message-requests");
  check("a message request sends a push on the messages channel", reqPushed && reqPush?.channelId === "messages", reqPush);
  check("push content never contains the message text", !pushed.some((p) => JSON.stringify(p).includes(secret)));

  // The token moves when another account signs in on the same device.
  check("the same device signing in as someone else moves the token", (await call("PUT", "/users/me/push-tokens", { token: dave.token, body: { token: token(1), platform: "ANDROID" } })).status === 200);
  const owner = (await db.query(`SELECT "userId" FROM push_tokens WHERE token = $1`, [token(1)])).rows[0];
  check("... and it now belongs to that account only", owner.userId === dave.id);
  check("removing someone else's token does nothing", (await call("DELETE", "/users/me/push-tokens", { token: carol.token, body: { token: token(1) } })).status === 200 && (await db.query(`SELECT 1 FROM push_tokens WHERE token = $1`, [token(1)])).rowCount === 1);
  check("sign-out removes this device's token", (await call("DELETE", "/users/me/push-tokens", { token: dave.token, body: { token: token(1) } })).status === 200 && (await db.query(`SELECT 1 FROM push_tokens WHERE token = $1`, [token(1)])).rowCount === 0);

  // DeviceNotRegistered -> the token is deleted.
  await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(2), platform: "IOS" } });
  deadTokens.add(token(2));
  await call("POST", "/users/me/push/test", { token: carol.token });
  check("a token Expo reports as DeviceNotRegistered is removed", (await db.query(`SELECT 1 FROM push_tokens WHERE token = $1`, [token(2)])).rowCount === 0);

  await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(3), platform: "IOS" } });
  await call("PUT", "/users/me/push-tokens", { token: carol.token, body: { token: token(4), platform: "ANDROID" } });
  await call("POST", "/auth/logout-all", { token: carol.token });
  check("sign out everywhere removes every device token", (await db.query(`SELECT count(*)::int AS n FROM push_tokens WHERE "userId" = $1`, [carol.id])).rows[0].n === 0);

  // The token limiter is a safety net keyed by account (not IP - every caller here shares
  // 127.0.0.1) and answers before any database read.
  const erin = await member("erin");
  const flood: number[] = [];
  for (let i = 0; i < 21; i += 1) {
    flood.push((await call("PUT", "/users/me/push-tokens", { token: erin.token, body: { token: token(30), platform: "ANDROID" } })).status);
  }
  const limited = await call("PUT", "/users/me/push-tokens", { token: erin.token, body: { token: token(30), platform: "ANDROID" } });
  check("a flood of token registrations is cut off with 429 after 20", flood.slice(0, 20).every((st) => st === 200) && flood[20] === 429 && limited.status === 429, flood);
  check("... with a Retry-After header", Number(limited.headers.get("retry-after")) > 0, limited.headers.get("retry-after"));
  check("another account on the same IP is unaffected", (await call("PUT", "/users/me/push-tokens", { token: dave.token, body: { token: token(31), platform: "ANDROID" } })).status === 200);
  check("an anonymous call is still refused by auth (401), not the account's bucket", (await call("PUT", "/users/me/push-tokens", { body: { token: token(32), platform: "ANDROID" } })).status === 401);
  check("other endpoints for the limited account still work", (await call("GET", "/users/me/notification-preferences", { token: erin.token })).status === 200);
  await call("DELETE", "/users/me/push-tokens", { token: dave.token, body: { token: token(31) } });

  await notificationsForEverything(db);
}


// ------------------------------------------------------------------ notify everything
async function adminTokenFor(db: Client, anyUserId: string): Promise<{ token: string; cleanup: () => Promise<void> }> {
  const adminEmail = ADMIN_EMAILS[0]!;
  let row = (await db.query(`SELECT id, role, "verificationStatus", "universityId" FROM users WHERE email = $1`, [adminEmail])).rows[0];
  let created = false;
  if (!row) {
    row = (
      await db.query(
        `INSERT INTO users (id, email, "fullName", role, "verificationStatus", "universityId", "authProviders", "updatedAt")
         SELECT gen_random_uuid(), $1, 'Smoke Admin', 'STUDENT', 'VERIFIED_STUDENT', "universityId", '{EMAIL}', now() FROM users WHERE id = $2
         RETURNING id, role, "verificationStatus", "universityId"`,
        [adminEmail, anyUserId],
      )
    ).rows[0];
    created = true;
  }
  const token = signAccessToken({ sub: row.id, email: adminEmail, role: row.role, verificationStatus: row.verificationStatus, universityId: row.universityId });
  return { token, cleanup: async () => { if (created) await db.query(`DELETE FROM users WHERE id = $1`, [row.id]); } };
}

async function rows(account: Account, scope = "everything"): Promise<any[]> {
  return (await call("GET", `/notifications?scope=${scope}&limit=50`, { token: account.token })).json?.data ?? [];
}

async function rowFor(account: Account, type: string, postId: string) {
  return (await rows(account)).find((n) => n.type === type && n.post?.id === postId);
}

async function notificationsForEverything(db: Client) {
  console.log("\nNotifications for everything");
  const eve = await member("eve");
  const frank = await member("frank");
  const gina = await member("gina");
  await call("PUT", "/users/me/push-tokens", { token: eve.token, body: { token: token(20), platform: "ANDROID" } });
  await call("PUT", "/users/me/push-tokens", { token: frank.token, body: { token: token(21), platform: "ANDROID" } });

  // Comments: the author, then earlier commenters.
  const post = (await call("POST", "/posts", { token: eve.token, body: { type: "POST", content: `Everything ${stamp}`, category: "GENERAL" } })).json.data;
  await call("POST", `/posts/${post.id}/comments`, { token: frank.token, body: { content: "first" } });
  const c1 = await rowFor(eve, "POST_COMMENTED", post.id);
  check("a comment notifies the author (POST_COMMENTED, actor = commenter)", c1?.actor?.id === frank.id, c1);
  check("... with a push on the comments category", await waitFor(() => pushesTo(token(20)).some((p) => p.data?.postId === post.id && /commented/.test(p.body)), 5000));
  await call("POST", `/posts/${post.id}/comments`, { token: gina.token, body: { content: "second" } });
  const c2 = (await rows(eve)).filter((n) => n.type === "POST_COMMENTED" && n.post?.id === post.id);
  check("a second comment refreshes the same row (latest commenter, unread)", c2.length === 1 && c2[0].actor?.id === gina.id && c2[0].readAt === null, c2);
  const reply = await rowFor(frank, "DISCUSSION_REPLY", post.id);
  check("earlier commenters get DISCUSSION_REPLY", reply?.actor?.id === gina.id, reply);
  check("the new commenter gets no reply row for their own comment", !(await rowFor(gina, "DISCUSSION_REPLY", post.id)));
  await call("POST", `/posts/${post.id}/comments`, { token: eve.token, body: { content: "author here" } });
  check("the author commenting does not notify themselves", (await rows(eve)).filter((n) => n.type === "POST_COMMENTED" && n.post?.id === post.id)[0]?.actor?.id === gina.id);
  check("... but does tell the other commenters", (await rowFor(gina, "DISCUSSION_REPLY", post.id))?.actor?.id === eve.id);

  // Old clients never see the new kinds.
  check("scope=all (builds from 6 Oct) hides the new kinds", !(await rows(eve, "all")).some((n) => n.type === "POST_COMMENTED"));
  check("scope=legacy hides them too", !(await rows(eve, "legacy")).some((n) => n.type === "POST_COMMENTED"));
  const unreadAll = (await call("GET", "/notifications/unread-count?scope=all", { token: eve.token })).json.data.count;
  const unreadEverything = (await call("GET", "/notifications/unread-count?scope=everything", { token: eve.token })).json.data.count;
  check("unread counts follow the scope", unreadEverything > unreadAll, { unreadAll, unreadEverything });

  // Comments category off -> no comment push (the row is still written).
  await call("PUT", "/users/me/notification-preferences", { token: eve.token, body: { comments: false } });
  const beforeOff = pushesTo(token(20)).length;
  await call("POST", `/posts/${post.id}/comments`, { token: frank.token, body: { content: "muted?" } });
  await sleep(1500);
  check("with comments off, no comment push", pushesTo(token(20)).length === beforeOff);
  await call("PUT", "/users/me/notification-preferences", { token: eve.token, body: { comments: true } });

  // Upranks.
  await call("PUT", `/posts/${post.id}/uprank`, { token: frank.token });
  check("an uprank notifies the author (POST_UPRANKED)", (await rowFor(eve, "POST_UPRANKED", post.id))?.actor?.id === frank.id);

  // Polls and quizzes.
  const poll = (await call("POST", "/posts", { token: eve.token, body: { type: "POLL", content: `Poll ${stamp}?`, options: ["Yes", "No"], category: "GENERAL" } })).json.data;
  await call("POST", `/posts/${poll.id}/vote`, { token: frank.token, body: { optionId: poll.poll.options[0].id } });
  check("a vote notifies the poll author (POLL_VOTED)", (await rowFor(eve, "POLL_VOTED", poll.id))?.actor?.id === frank.id);
  const quiz = (await call("POST", "/posts", { token: eve.token, body: { type: "QUIZ", content: `Quiz ${stamp}?`, options: ["A", "B"], correctOptionIndex: 0, category: "GENERAL" } })).json.data;
  await call("POST", `/posts/${quiz.id}/answer`, { token: gina.token, body: { optionId: quiz.quiz.options[1].id } });
  check("an answer notifies the quiz author (POLL_VOTED)", (await rowFor(eve, "POLL_VOTED", quiz.id))?.actor?.id === gina.id);
  check("... with quiz wording in the push", await waitFor(() => pushesTo(token(20)).some((p) => p.data?.postId === quiz.id && /answered/.test(p.body)), 5000));

  // Meetups.
  const meetup = (await call("POST", "/posts", { token: eve.token, body: { type: "MEETUP", title: `Chai ${stamp}`, eventAt: new Date(Date.now() + 86_400_000).toISOString() } })).json.data;
  await call("PUT", `/posts/${meetup.id}/participation`, { token: frank.token });
  check("\"I'm in\" notifies the meetup author (MEETUP_JOINED)", (await rowFor(eve, "MEETUP_JOINED", meetup.id))?.actor?.id === frank.id);
  const joinedAgain = (await rows(eve)).filter((n) => n.type === "MEETUP_JOINED").length;
  await call("PUT", `/posts/${meetup.id}/participation`, { token: frank.token });
  check("tapping again (idempotent) adds nothing", (await rows(eve)).filter((n) => n.type === "MEETUP_JOINED").length === joinedAgain);

  // Teams: declined, and a member leaving.
  const team = (await call("POST", "/posts", { token: eve.token, body: { type: "TEAM", title: `Team ${stamp}`, content: "Build it", skills: ["React"], spots: 3, purpose: "RESEARCH" } })).json.data;
  await call("POST", `/posts/${team.id}/join-requests`, { token: frank.token, body: { message: "Me please", skills: ["React"] } });
  await call("POST", `/posts/${team.id}/join-requests`, { token: gina.token, body: { message: "Me too", skills: ["Node"] } });
  const requests = (await call("GET", `/posts/${team.id}/join-requests`, { token: eve.token })).json.data as any[];
  const frankReq = requests.find((r) => r.applicant?.id === frank.id);
  const ginaReq = requests.find((r) => r.applicant?.id === gina.id);
  await call("POST", `/join-requests/${frankReq.id}/decline`, { token: eve.token });
  check("a declined request notifies the applicant (JOIN_DECLINED)", (await rowFor(frank, "JOIN_DECLINED", team.id))?.actor?.id === eve.id);
  check("... with a push", await waitFor(() => pushesTo(token(21)).some((p) => p.data?.postId === team.id && /declined/.test(p.body)), 5000));
  await call("POST", `/join-requests/${ginaReq.id}/accept`, { token: eve.token });
  await call("DELETE", `/posts/${team.id}/participation`, { token: gina.token });
  check("a member leaving notifies the author (TEAM_MEMBER_LEFT)", (await rowFor(eve, "TEAM_MEMBER_LEFT", team.id))?.actor?.id === gina.id);

  // Confessions stay anonymous in both directions.
  const confession = (await call("POST", "/posts", { token: eve.token, body: { type: "CONFESSION", content: `Secret ${stamp}` } })).json.data;
  await call("POST", `/posts/${confession.id}/comments`, { token: frank.token, body: { content: "same" } });
  const confRow = await rowFor(eve, "POST_COMMENTED", confession.id);
  check("a comment on a confession notifies its author without naming the commenter", !!confRow && confRow.actor === null, confRow);
  await call("POST", `/posts/${confession.id}/comments`, { token: eve.token, body: { content: "author reply" } });
  const confReply = await rowFor(frank, "DISCUSSION_REPLY", confession.id);
  check("the confession author's reply never names them to commenters", !!confReply && confReply.actor === null, confReply);
  const confPushes = pushed.filter((p) => p.data?.postId === confession.id);
  check("confession pushes name nobody", confPushes.length > 0 && confPushes.every((p) => !p.body.includes("Priv ")), confPushes);
  const raw = await db.query(`SELECT count(*)::int AS n FROM notifications WHERE "postId" = $1 AND "actorId" IS NOT NULL`, [confession.id]);
  check("... not even in the database", raw.rows[0].n === 0);

  // Admin removal.
  const admin = await adminTokenFor(db, eve.id);
  try {
    const removed = await call("DELETE", `/posts/${post.id}`, { token: admin.token });
    const row = await rowFor(eve, "POST_REMOVED", post.id);
    check("an admin removal notifies the author (POST_REMOVED, no actor)", removed.status < 300 && !!row && row.actor === null, row);
  } finally {
    await admin.cleanup();
  }

  // Message request accepted, and being added to a group: pushes.
  const sent = await call("POST", "/message-requests", { token: frank.token, body: { receiverId: eve.id, message: "hello" } });
  const requestId = sent.json?.data?.request?.id ?? sent.json?.data?.id;
  await call("POST", `/message-requests/${requestId}/accept`, { token: eve.token });
  check("an accepted message request pushes the sender, opening the chat",
    await waitFor(() => pushesTo(token(21)).some((p) => p.data?.kind === "conversation" && /accepted your message request/.test(p.body)), 5000));
  const group = await call("POST", "/conversations/groups", { token: gina.token, body: { name: `Group ${stamp}`, memberIds: [eve.id, frank.id] } });
  check("being added to a group pushes the new members",
    group.status < 300 && (await waitFor(() => pushesTo(token(20)).some((p) => /added you to the group/.test(p.body)) && pushesTo(token(21)).some((p) => /added you to the group/.test(p.body)), 5000)));
  check("the creator gets no 'added you' push", !pushed.some((p) => /added you to the group/.test(p.body) && p.title === `Group ${stamp}` && p.to === token(22)));
}

let apiLog = "";

async function main() {
  console.log(`Privacy / consent / deletion / push smoke test (API on :${PORT}, push stand-in on :${PUSH_PORT})`);
  await new Promise<void>((resolve) => pushServer.listen(PUSH_PORT, resolve));

  const api: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
      EMAIL_PROVIDER: "console",
      OTP_EXPOSE_IN_RESPONSE: "true",
      NODE_ENV: "development",
      PUSH_NOTIFICATIONS_ENABLED: "true",
      EXPO_PUSH_API_URL: `http://localhost:${PUSH_PORT}/push/send`,
      EXPIRY_SWEEP_INTERVAL_MS: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  api.stdout?.on("data", (chunk) => (apiLog += chunk));
  api.stderr?.on("data", (chunk) => (apiLog += chunk));

  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();

  try {
    const up = await waitFor(() => /listening|Server started/.test(apiLog), 30_000);
    if (!up) throw new Error(`API instance did not start:\n${apiLog}`);
    await run(db);
  } finally {
    api.kill();
    pushServer.close();
    await db.end();
  }

  const internal = apiLog.match(/INTERNAL_ERROR|Unhandled/g)?.length ?? 0;
  check("no internal errors in the API log", internal === 0, apiLog.split("\n").filter((l) => /INTERNAL|Unhandled|error/i.test(l)).slice(0, 5));
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
