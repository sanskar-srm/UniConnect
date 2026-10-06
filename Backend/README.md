# UniConnect API

Node.js + TypeScript + Express 5 backend for UniConnect, a verified-university academic
social network. Postgres (Supabase-hosted) via Prisma 7.

Express — not Postgres RLS — is the authorization boundary here. The server connects with a
privileged Postgres role and enforces every rule in middleware and route handlers.

## Quickstart

```bash
npm install
cp .env.example .env          # then paste your DATABASE_URL and set the JWT secrets
npm run prisma:generate
npm run db:apply prisma/migrations/*/migration.sql   # see DATABASE.md - Prisma migrate cannot
npm run db:record                                    # talk to the Supabase pooler
npm run db:seed               # REQUIRED: users have FK constraints into universities
npm run db:rls                # deny-by-default RLS
npm run dev
```

Server listens on `http://localhost:4000`, API mounted at `/api/v1`.

Verify it end to end:

```bash
npm run smoke:features # starts its own API on :4200 (photo upload off): domain-gated sign-up,
                       # Student/Faculty registration, likes, upranks + ranking, filters, polls,
                       # quizzes, announcements + notifications, DB-level attacks (170 checks)
npm run smoke          # auth + feed (37 checks)            - needs a running server
npm run smoke:chat     # chat, requests, realtime (102)     - needs a running server with photo upload OFF
npm run smoke:profile  # registration/edit, photo pipeline  - needs a running server (75 checks with
                       # photo upload off, 50 with it on)
npm run db:clean-test  # remove the accounts the suites create
```

`smoke:chat` registers its accounts, and registration requires a photo while Cloudinary is
configured. Point it at an instance with photo upload off, e.g.
`PORT=4300 CLOUDINARY_CLOUD_NAME= CLOUDINARY_API_KEY= CLOUDINARY_API_SECRET= npm run dev` and
`SMOKE_BASE_URL=http://localhost:4300 npm run smoke:chat`.

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string - Supabase **session** pooler, port 5432 (see DATABASE.md) |
| `DIRECT_URL` | Connection string used by CLI tooling and the db scripts |
| `DB_POOL_MAX` | node-postgres pool ceiling (default 5) |
| `PORT`, `API_PREFIX`, `NODE_ENV` | Server basics |
| `CORS_ORIGINS` | Comma-separated allowlist, or `*` for local dev |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | 32+ char random strings, different from each other |
| `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS` | Token lifetimes (default 15 min / 30 days) |
| `OTP_LENGTH`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS` | OTP policy |
| `OTP_EXPOSE_IN_RESPONSE` | Echo the OTP in the API response for local testing. Forced off when `NODE_ENV=production` |
| `EMAIL_PROVIDER` | `console` (log the OTP) or `resend` |
| `EMAIL_FROM`, `RESEND_API_KEY` | Only used when `EMAIL_PROVIDER=resend` |
| `GOOGLE_AUTH_ENABLED`, `GOOGLE_CLIENT_IDS` | Google sign-in flag + accepted audiences (comma-separated) |
| `SEED_*` | University name/short name and verified email domains used by the seed script |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Profile photo storage. All three set = uploads on; all empty = off. Partially set = the server refuses to boot |
| `CLOUDINARY_AVATAR_FOLDER` | Optional folder prefix for profile photos |
| `PROFILE_PHOTO_MAX_BYTES` | Largest accepted profile photo (default 5 MB) |

The server refuses to boot on invalid config: `src/config/env.ts` validates everything with
zod and prints the offending keys.

## API

All responses are `{ "data": ... }` on success and
`{ "error": { code, message, details?, requestId } }` on failure.

### Auth — `/api/v1/auth`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/config` | — | Feature flags for the client (is Google enabled, OTP policy) |
| `POST` | `/otp/request` | — | Signup **and** login, `{ email }`. Only university domains (students' and faculty's, from `universities`) get a code; anything else is **400** with `details.reason = "UNSUPPORTED_EMAIL_DOMAIN"`. An unknown address creates a `PENDING_OTP` account whose role the domain decides; the name comes later from registration |
| `POST` | `/otp/verify` | — | Redeems the code, settles verification status, returns user + tokens |
| `POST` | `/google` | — | Verifies a Google ID token server-side. Login method only — never auto-verifies |
| `POST` | `/refresh` | — | Rotates the refresh token; old token is revoked |
| `POST` | `/logout` | — | Revokes the token's whole rotation family server-side |
| `POST` | `/logout-all` | Bearer | Revokes every session for the user |
| `GET` | `/me` | Bearer | Current user |

### Feed — `/api/v1/posts`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/` | Bearer | Cursor-paginated feed, scoped to the caller's university. `?limit=&cursor=&category=&type=&authorId=&sort=ranked\|latest&from=everyone\|connections`. `from=connections` keeps only posts by the caller's accepted connections (never confessions). Each post also carries `viewer.isConnection` (the connection badge), `expiresAt` (polls / quizzes), `autoDeleteAt` (when it will be removed automatically) and `poll.closed` / `quiz.closed`. `ranked` (default) orders by `rankedAt` (creation time lifted by upranks); `latest` by creation time. Each post carries `viewer { liked, upranked, isAuthor }`, and `poll` / `quiz` state - loaded per page in batched queries, never per post |
| `POST` | `/` | Bearer + verified | `type` = `POST` (default) \| `POLL` \| `QUIZ` \| `ANNOUNCEMENT`. Polls/quizzes take `options` (2-10, distinct); quizzes `correctOptionIndex`; announcements `audience` = `ALL` \| `DEPARTMENT` and are **verified faculty only** (403 otherwise; a trigger enforces it too). A department announcement always targets the author's own department and notifies that department's students |
| `GET` | `/:id` | Bearer | Post detail. A department announcement is 404 outside its department |
| `DELETE` | `/:id` | Bearer (author) | Soft delete |
| `PUT` / `DELETE` | `/:id/like` | Bearer + verified | Like / unlike. Idempotent; returns `{ liked, likeCount }` |
| `PUT` / `DELETE` | `/:id/uprank` | Bearer + verified | Uprank / remove. Idempotent; not on your own post (403); returns `{ upranked, uprankCount }` |
| `POST` | `/:id/vote` | Bearer + verified | `{ optionId }` on a poll. Once per user (409 after), 409 once the poll has closed; returns the post with results |
| `POST` | `/:id/answer` | Bearer + verified | `{ optionId }` on a quiz. Once per user (409), never the author's own, 409 once closed; the database marks it; returns the post with the verdict and the correct option |
| `DELETE` | `/:id/participation` | Bearer + verified | Meetup: leave. Team / hackathon: an accepted member leaves the team - a full team reopens and its automatic removal is cancelled |

Since 6 Oct 2026 a `POLL` / `QUIZ` body may carry `expiresAt` (5 minutes to 30 days ahead): voting closes then, everyone sees the
final results, and the post is removed an hour later. A `MEETUP` with `eventAt` shows "started" from then and is removed 30 minutes
later. A `TEAM` / `HACKATHON` post that fills up is removed an hour later unless a member leaves. A `TEAM` body may carry `purpose`
(`RESEARCH`, `GROUP_PROJECT`, `HACKATHON`, `COMPETITION`, `STARTUP`, `OTHER` + `purposeOther`). See `src/services/expiry.service.ts`.
| `GET` | `/:id/comments` | Bearer | Cursor-paginated, oldest first, flat |
| `POST` | `/:id/comments` | Bearer + verified | Flat comment |
| `DELETE` | `/api/v1/comments/:id` | Bearer (author) | Soft delete |

### Own profile — `/api/v1/users/me`

Always the signed-in account; no route or body field names another user.

| Method | Path | Auth | Notes |
|---|---|---|---|
| `PUT` | `/profile` | Bearer | Student: `{ fullName, dateOfBirth, departmentId, branchId, gender }` - `dateOfBirth` required since 6 Oct 2026 (may be omitted only when one is already stored; students registered before then get `needsDateOfBirth: true` on `/auth/me` and are prompted, not blocked) (`branchId` required when the department has branches, refused when it has none). Faculty: `{ fullName, namePrefix, departmentId, designation, gender }`. Faculty: optional `dateOfBirth` (YYYY-MM-DD, null clears). Both: optional `bio` (up to 200 characters; `""` clears, omitted keeps) and `photoPublicId`. The role is the account's own (from its email domain); `role` may be sent as a confirmation and is required on the first save (registration). Faculty fields on a student account, a branch on a faculty account, or a role mismatch are rejected. Returns the updated user |
| `POST` | `/photo-upload` | Bearer | A signed, single-use ticket to upload one photo straight to Cloudinary. **503** until the `CLOUDINARY_*` variables are set |

Profile photo flow: ticket -> the app uploads to Cloudinary -> `PUT /profile` with the
`photoPublicId` -> the server confirms the asset with Cloudinary's Admin API, stores its
`secure_url`, and deletes the previous photo. The API secret never leaves the server.

### People — `/api/v1/users`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/search?q=&limit=` | Bearer | Verified, active members by name, then department/university. Min 2 chars, max 25 results, caller excluded, no emails |
| `GET` | `/:id` | Bearer | Public profile (never email, date of birth or gender) + `relationship` (`self`, `conversation`, `request_sent`, `request_received`, `request_declined`, `none`) + `canMessage`, and `connection` (`self`, `none`, `outgoing`, `incoming`, `connected`, `unavailable`), `canConnect`, `connectionCount { count, capped }` (exact up to 99, then `100` + `capped: true`) and `mutualConnections { count, preview[≤3] }` |
| `GET` | `/:id/mutual-connections?limit=` | Bearer | `{ count, users }` - only the intersection of the caller's and that member's connections. No route returns anyone's full list |

### Connections — `/api/v1/connections`

One row per pair (unique pair key), so a duplicate request in either direction cannot exist. Connecting does not
open a chat - the first message still goes through a message request.

| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/` | Bearer + verified | `{ userId }`. `outcome`: `request_sent` (201), `request_pending`, `connected` (they had asked you - accepted on the spot), `already_connected`. **409** `details.reason = "cooldown"` within 72 h of the same person rejecting you |
| `POST` | `/:id/accept` | Bearer (receiver) | 404 to anyone else, 409 if already answered |
| `POST` | `/:id/reject` | Bearer (receiver) | Starts the requester's 72-hour cooldown. The requester is not notified; their state becomes the neutral `unavailable` |
| `DELETE` | `/:id` | Bearer (member) | The requester cancels a pending request, or either member removes a connection. The receiver of a pending request answers it instead (409) |
| `GET` | `/requests` | Bearer | Requests waiting for the caller's answer |
| `GET` | `/summary` | Bearer | `{ connectionCount { count, capped }, pendingIncoming }` |

### Chat — `/api/v1/conversations`

Every route answers **404** for a conversation the caller is not a member of (never 403), so ids cannot be probed.

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/` | Bearer | Inbox, newest activity first, keyset-paginated. Last message + unread count per row |
| `POST` | `/groups` | Bearer + verified | `{ name, memberIds }` - at least 2 others, at most 50 members. Caller becomes OWNER |
| `GET` | `/:id` | Bearer (member) | Conversation detail with members |
| `GET` | `/:id/messages` | Bearer (member) | Newest first, keyset-paginated |
| `POST` | `/:id/messages` | Bearer (member) + verified | `{ content, clientId? }`. Sender is always the token's user |
| `POST` | `/:id/read` | Bearer (member) | Moves the caller's read marker |
| `POST` | `/:id/members` | Bearer (group OWNER) | `{ userIds }` |
| `DELETE` | `/:id/members/me` | Bearer (member) | Leave a group; ownership passes on; an empty group is deleted |

### Message requests — `/api/v1/message-requests`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/?box=incoming\|outgoing` | Bearer | Pending requests |
| `POST` | `/` | Bearer + verified | `{ receiverId, message }`. Returns an `outcome`: `request_sent`, `request_pending`, `incoming_request` or `conversation_exists` - never a duplicate |
| `POST` | `/:id/accept` | Bearer (recipient) | Creates the direct conversation; the request's message becomes its first message |
| `POST` | `/:id/reject` | Bearer (recipient) | The sender may ask again after 7 days; the recipient may reach out any time |

### Notifications — `/api/v1/notifications`

The Activity tab. Written server-side when the event happens - an announcement notifies its
audience in the same transaction as the post; `(recipient, type, post)` is unique.

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/?scope=legacy\|all` | Bearer | Caller's notifications, newest first, keyset-paginated: actor, post id/title/excerpt/audience (`null` for connection rows), `connection`, `createdAt`, `readAt`. Without `scope=all` only `ANNOUNCEMENT` / `JOIN_REQUEST` / `JOIN_ACCEPTED` rows are returned - what installed builds from before 6 Oct 2026 can render. `all` adds `CONNECTION_REQUEST`, `CONNECTION_ACCEPTED`, `POST_LIKED`, `TEAM_FULL`, `POST_EXPIRING` and `POST_EXPIRED` (the last one outlives its post) |
| `GET` | `/unread-count?scope=` | Bearer | `{ count }`, same scope rule |
| `POST` | `/read` | Bearer | Marks all of the caller's notifications read |

### Realtime — `ws://<host>/api/v1/realtime`

A WebSocket on the API server itself. The first frame must be `{ "type": "auth", "token": "<access token>" }`;
the server answers `{ "type": "ready" }`, then pushes `message.created`, `conversation.updated`,
`conversation.removed`, `request.created`, `request.updated`, `notification.created`, `connection.updated` and `post.created`
(a connection posted - sent only to the author's connections, never for confessions) to the users they concern. The socket closes
with code **4001** when the token is invalid or expires - refresh and reconnect. It is receive-only: every
write goes through REST. Delivery is in-process, so it assumes a **single API instance** (see Progress.md).

### Reference — `/api/v1`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/universities` | — | Seeded universities with departments (signup form needs this) |
| `GET` | `/universities/:id/departments` | — | Departments for one university, in form order, each with its `branches` (empty when it has none) |
| `GET` | `/meta/categories` | — | Post category enum |
| `GET` | `/meta/post-types` | — | Post type enum (the feed filter) |
| `GET` | `/health` | — | Liveness + database probe (not under the API prefix) |

## Verification model

`resolveVerification()` in `src/services/verification.service.ts` is the single decision point,
and both the OTP path and the Google path funnel through it:

- email domain in `universities.emailDomains` → `STUDENT` / `VERIFIED_STUDENT`
- email domain in `universities.facultyEmailDomains` → `FACULTY` / `VERIFIED_FACULTY`
- anything else → **rejected** at `/otp/request` and `/google` (`requireSupportedDomain()`)

Domains match exactly (`x@evil.stu.srmuniversity.ac.in` is not a student address). The role
cannot be changed by the client: the profile route rejects a mismatch, and database CHECKs
make a STUDENT with `VERIFIED_FACULTY` (or a FACULTY without it) impossible. Accounts created
before the domain rule may still sit in `PENDING_MANUAL_VERIFICATION` at the `UNAFFILIATED`
placeholder; they can read but cannot post, comment, react or vote (`requireVerified`).

## Tokens

- **Access token** — JWT, 15 min, `Authorization: Bearer`. Carries id/email/role/status.
- **Refresh token** — opaque 48-byte random string. Only its SHA-256 hash is stored, so the
  database is the source of truth and logout is real.
- Rotation on every refresh. Presenting an already-rotated token means a replay, so the
  entire token family is revoked and the user must sign in again.

## Out of scope in this build

Projects/hackathons, clubs/events, mentorship, resource vault, opportunity board,
push notifications (Activity notifications are in-app only), AI features, moderation/admin, file/video upload other than profile
photos (so no chat attachments or group avatars), nested comment replies, and password login (this app is
OTP + Google only).
