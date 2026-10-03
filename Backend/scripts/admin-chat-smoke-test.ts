/**
 * Smoke test for deleting conversations and messages, and for the admin rules that can be checked without
 * signing in as the (real, hardcoded) admin:
 *
 *   - a non-university address that is not the admin is still refused at sign-in;
 *   - nobody who is not the author (and not the admin) can delete a post, and no payload
 *     carries an email while identities now carry isAdmin;
 *   - a direct chat can be deleted by either member, for both; the pair can start over;
 *   - a single message can be deleted by its sender, for everyone; in a group the owner may
 *     delete anyone's; other members get 403 and outsiders 404;
 *   - a group can be deleted only by its owner; outsiders get 404.
 *
 * Run against an API with photo upload off so registration completes, e.g.
 *   SMOKE_BASE_URL=http://localhost:4200 npm run smoke:admin-chat
 * then `npm run db:clean-test`.
 */
import "dotenv/config";
import { register } from "./smoke-kit";

const BASE = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const API = `${BASE}${PREFIX}`;
const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
const stamp = Date.now();

let passed = 0;
let failed = 0;

function check(label: string, ok: boolean, detail?: unknown) {
  if (ok) {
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
}

async function signUp(label: string, name: string): Promise<TestUser> {
  const email = `smoke.student.admin${label}.${stamp}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", { body: { email, code: requested.json?.data?.devCode } });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  const token = verified.json.data.tokens.accessToken;
  await register(call, { token, user: verified.json.data.user }, name);
  return { id: verified.json.data.user.id, token };
}

async function directChat(a: TestUser, b: TestUser): Promise<string> {
  const sent = await call("POST", "/message-requests", { token: a.token, body: { receiverId: b.id, message: "hello" } });
  const requestId = sent.json?.data?.request?.id;
  const accepted = await call("POST", `/message-requests/${requestId}/accept`, { token: b.token });
  return accepted.json?.data?.conversationId;
}

async function main() {
  console.log(`Admin + chat deletion smoke test (API ${API})`);

  // ------------------------------------------------------------------ sign-in rule
  const gmail = await call("POST", "/auth/otp/request", { body: { email: `smoke.outsider.admin.${stamp}@gmail.com` } });
  check("a Gmail address that is not the admin is still refused", gmail.status >= 400 && gmail.status < 500, gmail);

  const a = await signUp("a", "Admin Smoke A");
  const b = await signUp("b", "Admin Smoke B");
  const c = await signUp("c", "Admin Smoke C");

  const me = await call("GET", "/auth/me", { token: a.token });
  check("/auth/me carries isAdmin = false for an ordinary member", me.json?.data?.user?.isAdmin === false, me.json?.data);

  // ------------------------------------------------------------------------- posts
  const post = await call("POST", "/posts", {
    token: a.token,
    body: { type: "POST", category: "GENERAL", content: `admin smoke ${stamp}`, section: "UNILIFE" },
  });
  const postId = post.json?.data?.id;
  check("member creates a post", post.status === 201 && !!postId, post);
  check("post author carries isAdmin and no email", post.json?.data?.author?.isAdmin === false && !("email" in (post.json?.data?.author ?? {})));
  check("a fresh post is not removed", post.json?.data?.removedByAdmin === false);

  const foreignDelete = await call("DELETE", `/posts/${postId}`, { token: b.token });
  check("a non-admin cannot delete someone else's post (403)", foreignDelete.status === 403, foreignDelete);

  const ownDelete = await call("DELETE", `/posts/${postId}`, { token: a.token });
  check("the author deletes their own post", ownDelete.status === 200, ownDelete);
  const gone = await call("GET", `/posts/${postId}`, { token: b.token });
  check("an author-deleted post is gone (404), not a tombstone", gone.status === 404, gone);

  // ------------------------------------------------------------------ direct chats
  const conversationId = await directChat(a, b);
  check("a direct chat exists", !!conversationId);
  const second = await call("POST", `/conversations/${conversationId}/messages`, { token: a.token, body: { content: "second" } });
  const secondId = second.json?.data?.id;

  // ------------------------------------------------------------- deleting one message
  const notMine = await call("DELETE", `/conversations/${conversationId}/messages/${secondId}`, { token: b.token });
  check("the other member cannot delete my message in a direct chat (403)", notMine.status === 403, notMine);
  const strangerMsg = await call("DELETE", `/conversations/${conversationId}/messages/${secondId}`, { token: c.token });
  check("a non-member cannot delete a message (404)", strangerMsg.status === 404, strangerMsg);
  const mineDeleted = await call("DELETE", `/conversations/${conversationId}/messages/${secondId}`, { token: a.token });
  check("the sender deletes their own message", mineDeleted.status === 200, mineDeleted);
  const afterDelete = await call("GET", `/conversations/${conversationId}/messages`, { token: b.token });
  check(
    "the deleted message is gone for the other member too",
    afterDelete.status === 200 && !(afterDelete.json?.data ?? []).some((row: any) => row.id === secondId),
    afterDelete.json,
  );
  const twice = await call("DELETE", `/conversations/${conversationId}/messages/${secondId}`, { token: a.token });
  check("deleting it again is 404", twice.status === 404, twice);

  const outsider = await call("DELETE", `/conversations/${conversationId}`, { token: c.token });
  check("a non-member cannot delete the chat (404)", outsider.status === 404, outsider);

  const deleted = await call("DELETE", `/conversations/${conversationId}`, { token: b.token });
  check("either member deletes the direct chat", deleted.status === 200, deleted);

  const forA = await call("GET", `/conversations/${conversationId}`, { token: a.token });
  check("it is gone for the other member too (404)", forA.status === 404, forA);
  const messages = await call("GET", `/conversations/${conversationId}/messages`, { token: b.token });
  check("its messages are gone (404)", messages.status === 404, messages);

  const inbox = await call("GET", "/conversations", { token: a.token });
  check("it left both inboxes", !(inbox.json?.data ?? []).some((row: any) => row.id === conversationId), inbox.json);

  const profile = await call("GET", `/users/${b.id}`, { token: a.token });
  check("the pair starts over: relationship is none", profile.json?.data?.relationship?.status === "none", profile.json?.data?.relationship);
  check("profile cards carry isAdmin", profile.json?.data?.user?.isAdmin === false || profile.json?.data?.isAdmin === false, profile.json?.data);

  const again = await call("POST", "/message-requests", { token: a.token, body: { receiverId: b.id, message: "hi again" } });
  check("a new message request can be sent", again.status === 201 && again.json?.data?.outcome === "request_sent", again);

  // ------------------------------------------------------------------------ groups
  const group = await call("POST", "/conversations/groups", { token: a.token, body: { name: "Admin smoke group", memberIds: [b.id, c.id] } });
  const groupId = group.json?.data?.id;
  check("a group exists", group.status === 201 && !!groupId, group);

  const fromB = await call("POST", `/conversations/${groupId}/messages`, { token: b.token, body: { content: "from b" } });
  const fromC = await call("POST", `/conversations/${groupId}/messages`, { token: c.token, body: { content: "from c" } });
  const memberOnMember = await call("DELETE", `/conversations/${groupId}/messages/${fromB.json?.data?.id}`, { token: c.token });
  check("a group member cannot delete another member's message (403)", memberOnMember.status === 403, memberOnMember);
  const ownerOnMember = await call("DELETE", `/conversations/${groupId}/messages/${fromB.json?.data?.id}`, { token: a.token });
  check("the group owner deletes a member's message", ownerOnMember.status === 200, ownerOnMember);
  const memberOwn = await call("DELETE", `/conversations/${groupId}/messages/${fromC.json?.data?.id}`, { token: c.token });
  check("a group member deletes their own message", memberOwn.status === 200, memberOwn);

  const memberDelete = await call("DELETE", `/conversations/${groupId}`, { token: b.token });
  check("a member who is not the owner cannot delete the group (403)", memberDelete.status === 403, memberDelete);

  const ownerDelete = await call("DELETE", `/conversations/${groupId}`, { token: a.token });
  check("the owner deletes the group", ownerDelete.status === 200, ownerDelete);
  const groupGone = await call("GET", `/conversations/${groupId}`, { token: c.token });
  check("the group is gone for every member (404)", groupGone.status === 404, groupGone);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
