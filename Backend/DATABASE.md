# Working with the Supabase database

The schema is live on Supabase (PostgreSQL 17.6, ap-southeast-1). Getting it there exposed
a constraint worth writing down, because it changes the normal Prisma workflow.

## Prisma's migration engine cannot use this database

Supabase only exposes a connection pooler. Prisma's migration engine could not hold a
connection through it:

| Attempt | Result |
|---|---|
| `prisma migrate dev` via transaction pooler (6543) | `P1017 Server has closed the connection` |
| `prisma migrate dev` via session pooler (5432) | `P1017`, schema left half-applied |
| `prisma migrate resolve` | `Timed out trying to acquire a postgres advisory lock` |
| `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true prisma migrate resolve` | `P1017` |
| Plain `pg` client, 15 sequential queries | **OK** |
| Prisma **Client** (adapter-pg), reads and writes | **OK** |

So the query path is healthy; only the Rust migration engine cannot cope with the pooler.
The half-applied first run created all 7 tables and 5 enums but **zero of 8 foreign keys**,
which is exactly the kind of silent partial failure worth checking for.

### The workflow that does work

```bash
# 1. Edit prisma/schema.prisma, then generate SQL WITHOUT touching the database:
# (Prisma 7 removed --from-schema-datasource; the datasource now comes from prisma.config.ts.)
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --script -o prisma/migrations/<timestamp>_<name>/migration.sql

# 2. Apply it statement by statement (resumable, tolerates dropped connections):
npm run db:apply prisma/migrations/<timestamp>_<name>/migration.sql

# 3. Record it in _prisma_migrations (what `migrate resolve --applied` would do):
npm run db:record

# 4. Regenerate the client:
npm run prisma:generate
```

Migrations containing trigger functions (`$$` bodies) must be applied with `--whole`, e.g. the
chat migration: `node scripts/apply-sql.cjs prisma/migrations/20260922000000_chat/migration.sql --whole`.
Sending the file as one query also makes Postgres run it as a single implicit transaction, so a
dropped connection leaves nothing half-applied.

`scripts/apply-sql.cjs` splits the file, runs one statement per round trip, reconnects if
the pooler hangs up, and treats "already exists" as success — so re-running it after a drop
finishes the job instead of starting over. Pass `--whole` for files containing `DO $$ ... $$`
blocks (that is how `prisma/rls.sql` is applied).

## Two URLs, on purpose

| Variable | Port | Used by | Why |
|---|---|---|---|
| `DATABASE_URL` | 5432 (session pooler) | the API server | Session mode supports the prepared statements Prisma issues |
| `DIRECT_URL` | 5432 (session pooler) | CLI tooling and the scripts | Kept separate so either can be repointed independently |

The transaction pooler (**6543**) is deliberately **not** used. It is built for serverless
functions opening many short-lived connections; this is a long-lived Node server, and
PgBouncer's transaction mode does not support the prepared statements Prisma relies on.

## Connections drop intermittently

Even on the session pooler, connections are dropped without warning — the seed failed twice
with `Connection terminated unexpectedly` partway through, then succeeded unchanged on the
third run. `src/db/prisma.ts` mitigates this: `max: 5`, `idleTimeoutMillis: 10_000` so stale
sockets are recycled before they are handed to a query, `keepAlive: true`, and a 15s connect
timeout.

If the API starts failing on database calls, run the probe first — it separates bad
credentials from an unusable pooler:

```bash
npm run db:doctor
```

## Scripts

| Command | What it does |
|---|---|
| `npm run db:doctor` | Connects on both URLs, reports host/user/db and whether the connection survives a second query |
| `npm run db:apply <file.sql> [--whole]` | Resumable statement-by-statement SQL applier |
| `npm run db:record [name]` | Marks migrations applied in `_prisma_migrations` |
| `npm run db:seed` | University, departments, and the `UNAFFILIATED` placeholder |
| `npm run db:rls` | Applies deny-by-default RLS |
| `npm run db:clean-test [--also <email>]` | Removes accounts left behind by `npm run smoke` |

## Current seeded state

| | |
|---|---|
| University | SRM University Delhi-NCR, Sonepat, Haryana (`SRMUH`) |
| Student domain | `stu.srmuniversity.ac.in` → `VERIFIED_STUDENT` |
| Faculty domain | `srmuniversity.ac.in` → `VERIFIED_FACULTY` |
| Departments | Engineering (`ENGG`), Science and Humanities (`S&H`), Law (`LAW`), Management (`MGMT`), in that form order |
| Branches | Engineering only: CSE CORE, CSE DSAI, CSE CS, CSE CEDA, CSE AIML, Mechanical, Electrical and Electronics, Biomedical |
| Placeholder | `UNAFFILIATED` — holds anyone whose domain does not match, since `users.universityId` is NOT NULL |

Change any of these with the `SEED_*` variables in `.env`, then re-run `npm run db:seed`
(every write is an upsert, so it is safe to repeat).

## Chat schema (migration `20260922000000_chat`)

| Table | Purpose | Key constraints |
|---|---|---|
| `conversations` | One row per 1-to-1 or group chat | `directKey` UNIQUE (sorted pair of user ids) - one direct chat per pair; CHECK: direct has key and no name, group has name and no key |
| `conversation_members` | Membership + role (`OWNER`/`MEMBER`) + `lastReadAt` | PK `(conversationId, userId)` |
| `messages` | Chat messages | CHECK: 1-4000 non-blank chars; index `(conversationId, createdAt DESC, id DESC)` |
| `message_requests` | First-contact gate | `pairKey` UNIQUE - one row per unordered pair, so duplicate pending requests are impossible in either direction; CHECK sender != receiver; CHECK pairKey is canonical |

Triggers - these bind **every** role, including the API's `postgres` role which has `BYPASSRLS`:

- `messages_sender_is_member` - a message can only be written by a current member of its conversation.
- `conversation_members_rules` - only the two users named in a direct chat's key can be its members (caps it at 2).
- `messages_touch_conversation` - bumps `conversations.lastActivityAt` for inbox ordering.

Also added: the `pg_trgm` extension (in the `extensions` schema) and a GIN trigram index on
`users.fullName` for people search. `npm run smoke:chat` attacks each of these rules with raw SQL.

## Profile fields (migration `20260923000000_profile`)

Profile data lives on `users` - there is no separate profile table. Added, all nullable so
existing accounts keep everything they had (they are asked to finish setup on next launch):

| Column | Type | Notes |
|---|---|---|
| `dateOfBirth` | `DATE` | CHECK >= 1900-01-01; the API also enforces "not in the future" and a minimum age of 15 |
| `gender` | enum `Gender` | `MALE`, `FEMALE`, `NON_BINARY`, `PREFER_NOT_TO_SAY` |
| `branch` | `TEXT` | CHECK 2-80 non-blank characters |
| `avatarPublicId` | `TEXT` | Cloudinary public_id of `avatarUrl` (the existing photo column); CHECK it is only set alongside `avatarUrl` |
| `profileCompletedAt` | `TIMESTAMPTZ` | Set by the first profile save |

Also: CHECK `users_faculty_role_verified_check` - `role = 'FACULTY'` requires
`verificationStatus` `VERIFIED_FACULTY` (or `PENDING_OTP`, the pre-code state). The Faculty
badge is derived from the role, so this is what guarantees nobody holds it without faculty
email verification. And CHECK `users_full_name_check` (2-120 non-blank characters).

The role itself is the existing `UserRole` enum (`STUDENT` / `FACULTY` / `ALUMNI`), set by
email verification. Profile setup confirms it; nothing lets a user choose it freely.

## Post types, reactions, notifications, branches (migration `20260924000000_post_types`)

Applied with `--whole` (one transaction). Dry-run first inside `BEGIN ... ROLLBACK` against the
live database to check the data remap, then applied, recorded, and drift-checked (empty diff).

**Data remap.** The four original departments (CSE, ECE, IT, MECH) were all engineering
disciplines. For each university that had them, the migration creates the four schools and
Engineering's eight branches, moves those users to Engineering, turns a free-text branch into
`branchId` only where it names one Engineering branch unambiguously (`Core`/`CSE CORE`,
`CEDA`, ...; legacy `MECH` -> Mechanical), and deletes the legacy rows. It then drops the
free-text `users.branch`. Live result: 5 registered users all on Engineering; 4 students got a
branch (3 x CSE CORE, 1 x CSE CEDA); the one faculty account has no branch (faculty have none).
On a fresh database the remap matches nothing and `npm run db:seed` creates the same rows.

| Table | Purpose | Key constraints |
|---|---|---|
| `branches` | A department's branches | UNIQUE `(departmentId, shortName)`; UNIQUE `(id, departmentId)` as the target of the user FK |
| `post_likes` | Who liked what | PK `(postId, userId)` - one like per user per post |
| `post_upranks` | Who upranked what | PK `(postId, userId)`; trigger refuses upranking your own post |
| `post_options` | Poll / quiz choices | UNIQUE `(postId, position)`; UNIQUE `(id, postId)`; CHECK text 1-200, position 0-19 |
| `quiz_keys` | A quiz's correct option, stored apart from anything the feed reads | PK `postId` (one key per quiz); FK `(correctOptionId, postId)` -> option of the same post |
| `poll_votes` | Poll votes | PK `(postId, userId)` - one vote; FK `(optionId, postId)` - an option of that poll |
| `quiz_attempts` | Quiz answers | PK `(postId, userId)` - one attempt; FK `(optionId, postId)`; `isCorrect` set by trigger |
| `notifications` | Activity tab rows | UNIQUE `(recipientId, type, postId)` - no duplicates; CHECK actor <> recipient |

New columns: `users.branchId` (FK `(branchId, departmentId)` -> `branches(id, departmentId)`, so a
branch always belongs to the user's own department), `users.namePrefix`, `users.designation`,
`departments.sortOrder`; `posts.type`, `posts.audience`, `posts.audienceDepartmentId`,
`posts.uprankCount`, `posts.rankedAt`. New enums: `PostType`, `AnnouncementAudience`,
`NamePrefix`, `FacultyDesignation`, `NotificationType`. New indexes include
`posts (universityId, rankedAt DESC, id DESC)` and `(universityId, type, rankedAt DESC, id DESC)`
for the ranked, filterable feed.

CHECKs added: `users_student_role_verified_check` (a STUDENT is never `VERIFIED_FACULTY`),
`users_faculty_fields_check` (prefix/designation only on FACULTY), `users_branch_check` (branch
only on a STUDENT with a department - needed because a composite FK skips rows with a NULL),
`posts_announcement_audience_check`, `posts_audience_department_check`, plus the option, branch
and notification checks above.

Triggers - like the chat ones, these bind every role including the API's `BYPASSRLS` role:

- `posts_before_write` - sets `rankedAt` on insert; an ANNOUNCEMENT must come from a
  `FACULTY`/`VERIFIED_FACULTY` author, and a DEPARTMENT one must target the author's own department.
- `post_likes_count`, `post_upranks_count` - keep `likeCount` / `uprankCount` (and `rankedAt`)
  exact. `INSERT ... ON CONFLICT DO NOTHING` inserts nothing and fires nothing, so repeats never
  double count.
- `post_upranks_guard` - no self-uprank.
- `poll_votes_rules`, `quiz_attempts_rules` - votes only on polls, answers only on quizzes and never
  by the quiz's author; **`isCorrect` is computed from `quiz_keys`**, overwriting whatever was written.
- `poll_votes_immutable`, `quiz_attempts_immutable` - a vote or answer cannot be changed.
- `poll_votes_count`, `quiz_attempts_count` - keep `post_options.voteCount` exact.
- `quiz_keys_rules` - only quizzes have a key, and it cannot move once the quiz has answers.

**Ranking.** `post_rank_time(createdAt, upranks) = createdAt + 12.5 h x log10(1 + upranks)` - the
log-scale approach of Reddit's "hot" sort. 1 uprank lifts a post ~3.8 h, 9 upranks ~12.5 h,
99 upranks ~25 h, so newer posts still overtake old popular ones. It is stored in
`posts.rankedAt` (maintained by the uprank trigger), which lets the ranked feed page on a stable
`(rankedAt, id)` keyset instead of computing a score per request.

`npm run smoke:features` attacks each of these rules with raw SQL, with a positive control for
each (the same statement with legitimate values must succeed).

## RLS status

The API role (`postgres`) has `BYPASSRLS`, so RLS never constrains the server - it exists so that a
leaked Supabase anon key exposes nothing. The profile migration added columns, not tables, so
`users` stays covered as before. All 19 tables have row level security enabled with **zero policies**, which denies everything
to any role that does not bypass RLS. `otp_codes`, `refresh_tokens`, the four chat tables, `quiz_keys`, `quiz_attempts`, `poll_votes` and
`notifications` additionally use `FORCE ROW LEVEL SECURITY`, and `anon`/`authenticated` have no grants on any of them. The chat tables
are deliberately **not** in the `supabase_realtime` publication - realtime is served by the API. Verified by assuming the `anon` role and querying:
`permission denied for table users`. The API is unaffected — it connects as the owner role.
Express remains the actual authorization boundary; this is defense in depth against a leaked
Supabase anon key.

## UniLife / UniLearn sections (migration `20260929000000_sections`)

Applied with `--whole` (one transaction) after a dry run in `BEGIN ... ROLLBACK`; recorded; drift
re-checked (empty diff). Its rollback, `rollback.sql` in the same folder, was also dry-run.
Additive only: nothing dropped or renamed.

**Backfill (idempotent).** `POLL` / `QUIZ` -> `section = UNILEARN` with `departmentId` = the author's
department (NULL if the author has none - such posts show under "All departments" only); every
other existing post keeps the column default `UNILIFE`. Live result: 7 posts UniLife, 1 quiz UniLearn.

New enums: `PostSection` (UNILIFE / UNILEARN), `PostStatus` (OPEN / CLOSED), `ImageAspect`
(SQUARE / PORTRAIT), `JoinRequestStatus`. New values: `PostType` IMAGE, MEETUP, CONFESSION, TEAM,
HACKATHON; `NotificationType` JOIN_REQUEST, JOIN_ACCEPTED.

New `posts` columns: `section`, `departmentId` (FK, SET NULL), `status`, `details` (JSONB,
validated by the API's zod schemas), `eventAt`, `spotsTotal`, `participantCount`, and the photo
fields `imageUrl`, `imagePublicId`, `imageWidth`, `imageHeight`, `imageAspect`, `imageFormat`.
Indexes `(universityId, section, rankedAt DESC, id DESC)` and
`(universityId, section, departmentId, rankedAt DESC, id DESC)` serve the two feeds.

| Table | Purpose | Key constraints |
|---|---|---|
| `post_participants` | Meetup "I'm in", and accepted team / hackathon members | PK `(postId, userId)`; immutable |
| `join_requests` | "I have these skills" / "Request to join" on TEAM and HACKATHON posts | UNIQUE `(postId, applicantId)`; CHECK message 1-500, <= 10 skills |

CHECKs: `posts_section_type_check` (which types live in which section; POST in both),
`posts_image_check` (only IMAGE posts, only UniLife, every field present, 1:1 or 4:5 within 1%),
`posts_department_section_check`, `posts_spots_check`, `posts_participant_count_check`,
`posts_status_check`.

Triggers (bind every role, like the others):

- `posts_section_rules` - on insert a UniLearn post's `departmentId` is set from the author's row
  (any value supplied is overwritten); on update the section cannot change and a confession
  cannot become a named post (or the reverse).
- `post_participants_rules` - locks the post row, then refuses joining a non-joinable, closed,
  deleted, full, past (meetup) or own post, and a team member without an ACCEPTED request.
  The lock serialises races for the last place.
- `post_participants_count` - keeps `participantCount` exact and closes a TEAM / HACKATHON post
  when its last place is taken.
- `join_requests_rules` - requests only on TEAM / HACKATHON posts, never to your own.

**Gotcha paid for:** PostgreSQL refuses to *use* an enum value added in the same transaction, so the
constraints and trigger bodies compare `"type"::text` rather than the enum.

**Confessions** keep the real `authorId` on the row (deletes, the daily limit, moderation by
database access). The API never serializes it: `author` is `null` in every response, lists by
author exclude confessions, and comments on a confession carry a per-post HMAC alias instead of
an author. There is no admin endpoint that reads it.

RLS enabled on both new tables (forced on `join_requests`), grants revoked; `prisma/rls.sql` updated.
`npm run smoke:sections` attacks each rule with raw SQL, with a positive control.

## Admin removal (migration `20261003000000_admin_removal`)

One nullable column, `posts.removedByAdminAt TIMESTAMPTZ(6)`. Set when the hardcoded admin
(`src/config/admin.ts` - there is no admin table or flag in the database) deletes someone else's
post: the row stays `isDeleted = false`, so it is still listed, and `serializePost` returns a
"Deleted by Admin" tombstone with title, content, tags, image, options and details withheld.
Every write path (`assertPostWritable` in `post.service.ts`) refuses it with 409; its comments are
not listed. An author deleting their own post still sets `isDeleted` as before. Applied with
`db:apply`, recorded, drift re-checked (empty). **Rollback:**
`node scripts/apply-sql.cjs prisma/migrations/20261003000000_admin_removal/rollback.sql`, delete its
`_prisma_migrations` row, revert the schema and the code that reads the column, `npm run prisma:generate`.

Deleting a conversation (`DELETE /conversations/:id`) needs no migration: members and messages go
by the existing `ON DELETE CASCADE`, and an accepted message request's `conversationId` becomes
NULL (`ON DELETE SET NULL`), which the request flow already treats as "the pair starts over".

## Connections, post expiry, profile changes (migration `20261006000000_connections_expiry`)

Dry-run together with its `rollback.sql` inside `BEGIN ... ROLLBACK` against the live database,
then applied with `--whole` (one transaction), recorded, and drift re-checked (empty diff).
Additive except one drop: `users.graduationYear` (it held no data on the dev database; its values
cannot come back on rollback). New enum values are never used inside the migration itself
(PostgreSQL refuses an enum value added in the same transaction).

| Object | Purpose | Key constraints |
|---|---|---|
| `connections` (new) | One row per member pair: `requesterId`, `receiverId`, `status` (`PENDING`/`ACCEPTED`/`REJECTED`), `respondedAt`, `cooldownUntil` | `pairKey` UNIQUE (sorted pair) - no duplicate in either direction; CHECK not-to-self; CHECK `pairKey` canonical (`LEAST`/`GREATEST` on the uuids, as `message_requests`); CHECK `cooldownUntil` only on a `REJECTED` row; indexes `(requesterId, status)`, `(receiverId, status, createdAt DESC)`; RLS enabled **and forced**, grants revoked |
| `notifications.postId` | Now nullable | CHECK `notifications_subject_check`: a post or a connection is required |
| `notifications.connectionId` (new) | Connection rows | FK `ON DELETE CASCADE` (a cancelled request or removed connection takes its rows); UNIQUE `(recipientId, type, connectionId)` |
| `NotificationType` | + `CONNECTION_REQUEST`, `CONNECTION_ACCEPTED`, `POST_LIKED`, `TEAM_FULL`, `POST_EXPIRING`, `POST_EXPIRED` | |
| `posts.expiresAt` | Poll / quiz voting close | CHECK only on `POLL` / `QUIZ` |
| `posts.fullAt` | When a team / hackathon post filled | Set and cleared by the participants trigger |
| `posts.autoDeleteAt`, `autoDeleteWarnAt`, `autoDeleteWarnedAt`, `autoDeletedAt` | The automatic-removal schedule and its progress | CHECK the warning is never after the removal; indexes `(isDeleted, autoDeleteAt)`, `(isDeleted, autoDeleteWarnAt)` for the sweeper |
| `users_bio_check` | Bio up to 200 characters | |

**Trigger change:** `post_participants_count()` now, when a team / hackathon post's last place is
taken, also stamps `fullAt` and schedules its removal for one hour later (warning after 50
minutes). When a member of a full team leaves, it reopens the post (`OPEN`) and clears `fullAt`
and the whole schedule - the "cancel on withdraw" rule lives in the database, so no code path
can forget it. The two intervals mirror `src/config/expiry.ts`; change both together.

**Backfill:** meetups whose start is less than 30 minutes ago or still ahead got their schedule
(remove 30 minutes after the start, warn at the start). Meetups already over and teams already
full were deliberately left alone, so nothing existing is removed by surprise.

**The sweeper** (`src/services/expiry.service.ts`, started by `src/index.ts` every
`EXPIRY_SWEEP_INTERVAL_MS`, default 60 s) is database-driven: each step claims its rows with
`UPDATE ... FROM (SELECT ... FOR UPDATE SKIP LOCKED)` and writes the notification in the same
transaction, so it runs once per post even with several API instances, and a restart just
catches up. Removal is the same soft delete an author's delete does.

**Rollback:** `node scripts/apply-sql.cjs prisma/migrations/20261006000000_connections_expiry/rollback.sql --whole`,
delete the migration's `_prisma_migrations` row, revert `schema.prisma` and the code, `npm run prisma:generate`.
The six enum values stay (PostgreSQL cannot drop them; unused values are harmless).

`npm run smoke:connections` attacks each rule with raw SQL, with a positive control.

## Consent, deletion requests, push (migration `20261013000000_legal_privacy_push`)

| Object | Purpose | Rules enforced by the database |
|---|---|---|
| `user_consents` | Every acceptance of the Terms / Privacy Policy: versions, age confirmation, `SIGNUP` / `REPROMPT`, IP, user-agent, time. Newest row = current consent (`config/legal.ts` decides whether it is current) | **Append-only**: `user_consents_immutable` trigger refuses UPDATE; versions 1-20 chars |
| `deletion_requests` | A user's account deletion request and its admin processing (`PENDING` -> `APPROVED` -> `COMPLETED`, or `REJECTED`; `CANCELLED` by the user). `userId` / `processedById` are SET NULL so the record (with its `email` snapshot) outlives the account | `pendingKey` UNIQUE and equal to `userId` exactly while PENDING (one pending request per user, also under races); `cancelledAt` iff CANCELLED; `processedAt` iff APPROVED / REJECTED / COMPLETED; reason <= 500, notes <= 1000 |
| `push_tokens` | One Expo push token per app installation, owned by one user at a time | `token` UNIQUE, 10-255 chars; cascade with the user |
| `notification_preferences` | Per-category push switches; no row = all on | PK `userId`; cascade with the user |
| `OtpPurpose.REAUTH` | Re-authentication codes for deletion requests; the sign-in verify ignores them | - |

RLS enabled and **forced** on all four tables, grants revoked (`prisma/rls.sql` updated). Nothing in the
API hard-deletes a deletion request; erasing an account's data after `complete` is an operator step.

**Retention sweeper** (`src/services/retention.service.ts`, hourly, started by `src/index.ts`): deletes
`otp_codes` older than 24 hours and `refresh_tokens` that expired more than 30 days ago (they hold IP
addresses and user agents). The Privacy Policy states these periods - change both together.

**Rollback:** `node scripts/apply-sql.cjs prisma/migrations/20261013000000_legal_privacy_push/rollback.sql --whole`
(export `deletion_requests` first - they are the record of users' requests), delete the migration's
`_prisma_migrations` row, revert `schema.prisma` and the code, `npm run prisma:generate`. `REAUTH` stays in
the enum (unused).

`npm run smoke:privacy` attacks the pending-key, append-only and processed rules with raw SQL.

## Notifications for everything (migration `20261013120000_notify_everything`)

Eight `NotificationType` values: `POST_COMMENTED` (to the author), `DISCUSSION_REPLY` (to earlier
commenters, newest 100), `POST_UPRANKED`, `POLL_VOTED` (poll votes and quiz answers), `MEETUP_JOINED`,
`JOIN_DECLINED` (to the applicant), `TEAM_MEMBER_LEFT` (to the author), `POST_REMOVED` (admin removal, no
actor). All reuse the existing unique key `(recipientId, type, postId)`: a repeat refreshes the row (latest
actor, unread again) instead of adding one. On confessions `actorId` is always NULL, so a row can never
unmask a commenter or the author. Plus `notification_preferences.comments` (default true).

`GET /notifications?scope=everything` returns them; `scope=all` (builds from 6 Oct 2026) keeps the
connections-era set and `legacy` the original three.

**Rollback:** `node scripts/apply-sql.cjs prisma/migrations/20261013120000_notify_everything/rollback.sql --whole`
(deletes rows of the eight types and the column; the enum values stay), delete the `_prisma_migrations` row,
revert `schema.prisma`, `npm run prisma:generate`.
