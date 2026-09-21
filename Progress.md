# UniConnect — Project Progress Checkpoint

> **READ THIS FIRST — instructions for any AI tool picking up this project.**
>
> This file is the authoritative checkpoint. Treat it as the single source of truth for
> what exists, what works, and what is deliberately absent. Before writing any code:
>
> 1. Read this entire file, then read `Working.pdf` in the same folder for the deep
>    architecture, control-flow and data-flow explanation.
> 2. Read `Backend/DATABASE.md` before touching anything database related. It documents a
>    hard constraint that will waste your time if you rediscover it yourself.
> 3. **Do not re-plan or rebuild what is already done.** Continue from "Next steps" at the
>    bottom. Everything above that section is finished and verified working.
> 4. **Do not reintroduce mock or placeholder data anywhere.** The entire mock layer was
>    deliberately deleted. If an endpoint does not exist, the UI must say so plainly rather
>    than render invented content. This is a hard project rule.
> 5. Verify claims against the running system rather than assuming. `npm run db:doctor`,
>    `npm run smoke` and `npx tsc --noEmit` are cheap and will tell you the truth.
>
> Last updated: 21 September 2026.

---

## 1. What this project is

**UniConnect** — a verified-university academic social network. A student signs up with a
university email address, receives a one-time code, and once verified can post to and
comment on a feed scoped to their own university. Nobody outside a recognised university
domain can post.

The deployment target university is **SRM University Delhi-NCR, Sonepat, Haryana (SRMUH)**.
Student addresses look like `10323210264@stu.srmuniversity.ac.in` (registration number as
the local part).

### Deliberate architectural deviation from the original PRD

The source PRD assumed a serverless, Supabase-only design where the mobile client talks to
Postgres directly through PostgREST, with authorization enforced by Row Level Security.

**That is not what was built.** This project runs a real Node.js/Express API server in front
of Postgres. Authorization lives in Express middleware and route handlers. RLS is still
enabled with deny-by-default policies, but purely as defense in depth against a leaked
Supabase anon key — *Express is the actual authorization boundary*. Any future work must
respect this: put authorization logic in Express, not in Postgres policies.

---

## 2. Repository layout

`C:\Projects\AppDev\oxiq\` contains **two independent git repositories** plus these docs.
There is no repository at the `oxiq` root itself.

```
C:\Projects\AppDev\oxiq\
├─ Progress.md          <- this file (not in any repo)
├─ Working.pdf          <- deep technical documentation (not in any repo)
├─ Backend\             <- git repo #1 — the API server
└─ SRM_SocialNetwork\   <- git repo #2 — the Expo mobile app
```

Commit in the repo you are changing. Do not try to commit both at once.

---

## 3. Status at a glance

| Area | State |
|---|---|
| Database schema on Supabase | **Live and verified** — 7 tables, 5 enums, 8 FKs, 25 indexes |
| Seed data (SRMUH + departments) | **Live** |
| Row Level Security | **Enabled, deny-by-default, proven blocking the anon role** |
| Auth: email OTP signup/login | **Working end to end** |
| Auth: JWT access + refresh rotation | **Working, with reuse detection** |
| Auth: Google OAuth | **Built, disabled by feature flag** — needs client IDs |
| Feed CRUD + flat comments | **Working end to end** |
| Mobile app wired to the API | **Working on a real Android device** |
| Mock data in the mobile app | **Fully removed** |
| Backend automated smoke suite | **37/37 passing** |
| Implementation report | **Not written yet** — see Next steps |

### Proof the whole stack works

The live database contains data created through the real mobile app on a physical Android
device (`userAgent: okhttp/4.12.0`, which is Android's native HTTP client — not curl):

- User `10323210264@stu.srmuniversity.ac.in`, "Sanskar Bhadani", `role=STUDENT`,
  `verificationStatus=VERIFIED_STUDENT`, `authProviders={EMAIL}`
- One post: category `GENERAL`, title "First post", body "FP", `commentCount=1`
- One comment: "Haha"
- One active (unrevoked) refresh token

That chain — Android app → OTP request → OTP verify → JWT issued → Bearer-authenticated
write → Supabase row — is confirmed working.

---

## 4. Chronological log of work completed

All of this happened on 21 September 2026.

### Phase 1 — Requirements and survey

Surveyed the existing folders. `Backend/` held a 13-line Express hello-world in plain
JavaScript. `SRM_SocialNetwork/` held a real Expo 57 app with expo-router, NativeWind and
lucide icons, but **100% mock data and no authentication**. Node 22.17, npm 10.9, git 2.50
present; **Docker not installed**, so the prompt's "local Docker Postgres fallback" was
unavailable.

Decisions taken (user answered two, deferred two, rest defaulted with assumptions stated):

| Question | Decision |
|---|---|
| Database | Supabase (user supplied the connection string) |
| OTP delivery | Deferred by user → **console-logged**, behind a swappable provider interface |
| Google OAuth | Deferred by user → **built but feature-flagged off** |
| Backend location | Rewrite `Backend/` in place |
| Verified domain | Initially defaulted to `srmist.edu.in`; **later corrected by user to SRMUH** |
| Post categories | Full PRD list (13 categories) |
| Deployment | Local only |

### Phase 2 — Backend scaffold (commit `77dfa73`)

Express 5 + TypeScript + Prisma 7. Discovered Prisma 7 is a major break from v6:

- the generator is now `prisma-client` (not `prisma-client-js`) and requires an explicit
  `output` path — generated into `src/generated/prisma`
- configuration moved to `prisma.config.ts`; `package.json#prisma` is no longer read
- **a driver adapter is now mandatory** — added `@prisma/adapter-pg` + `pg`
- `.env` is no longer auto-loaded by the CLI; `prisma.config.ts` imports `dotenv/config`

Also hit TypeScript 7 removing `moduleResolution: node10`; switched to `"module": "node18"`.

Schema written: `universities`, `departments`, `users`, `otp_codes`, `refresh_tokens`,
`posts`, `comments`, with 5 enums and keyset-friendly composite indexes.

### Phase 3 — Auth, feed and middleware (commit `d8c433f`)

Services, routes, validation, rate limiting, error handling, seed script, README, and a
37-assertion smoke test. Typecheck clean.

### Phase 4 — RLS (commit `8acf53a`)

Deny-by-default RLS SQL plus convenience scripts.

### Phase 5 — Mobile integration (mobile commits `2854177`, `9db98f2`)

First committed a **safety checkpoint** of the mock prototype, because most of those screens
were untracked in git and deleting them would have been unrecoverable.

Then built the API client, auth context, React Query data layer, auth screens, and rewrote
every surviving screen against real endpoints. Deleted the entire mock layer. Net −1,577
lines. Verified with a full Metro Android bundle (10.8 MB, HTTP 200, no unresolved imports).

### Phase 6 — Google button crash fix (mobile commit `126484c`)

Runtime crash on Android: `Client Id property 'androidClientId' must be defined`.
`expo-auth-session` validates client IDs when the hook *runs*, and the hook was being called
before the feature-flag early return. Since hooks cannot be called conditionally, the
component was split into an outer gate (no hook) and an inner button (owns the hook).

### Phase 7 — Database brought up on Supabase (commit `f191e27`)

Corrected the seed to SRMUH domains, then fought the Supabase pooler. Details in section 8
— **this is the most important section for anyone continuing this work.**

Final verification: seed applied, RLS applied and proven, smoke suite 37/37, and the real
registration-number format `10323210264@stu.srmuniversity.ac.in` resolving to
`VERIFIED_STUDENT` at SRMUH.

---

## 5. Backend file inventory

`C:\Projects\AppDev\oxiq\Backend\` — ~3,078 lines excluding generated code.

### Entry and wiring

| File | Lines | Purpose |
|---|---|---|
| `src/index.ts` | 37 | Boot: connect DB, listen, SIGINT/SIGTERM graceful shutdown |
| `src/app.ts` | 69 | Express app: helmet, CORS, JSON body limit, request id, morgan, global rate limit, `/health`, mounts the API router, 404 + error handlers **last** |
| `src/routes/index.ts` | 12 | Mounts `/auth`, `/posts`, `/comments`, `/universities`, `/meta` |

### Configuration and infrastructure

| File | Lines | Purpose |
|---|---|---|
| `src/config/env.ts` | 73 | Zod-validated environment. **Process exits on invalid config**, printing offending keys. Derives `isProduction`, `googleClientIds`, `corsOrigins`, and forces OTP echo off in production |
| `src/db/prisma.ts` | 34 | Prisma client + `PrismaPg` adapter. Pool tuned for the Supabase pooler: `max: 5`, `idleTimeoutMillis: 10_000`, `keepAlive`, 15s connect timeout |
| `src/lib/logger.ts` | 25 | Structured logger — human-readable in dev, JSON in production |
| `src/types/express.d.ts` | 19 | Augments `Request` with `currentUser`, `validated`, `requestId` |

### Domain services (business logic lives here, not in routes)

| File | Lines | Purpose |
|---|---|---|
| `src/services/auth.service.ts` | 311 | OTP request/verify, account creation, `settleVerification`, Google ID-token verification and account linking |
| `src/services/session.service.ts` | 149 | Token issuance, rotation with **reuse detection**, revocation |
| `src/services/verification.service.ts` | 74 | **`resolveVerification()` — the single authority on whether an email means verified membership.** Both the OTP path and the Google path call it |
| `src/services/post.service.ts` | 208 | Feed keyset pagination, post CRUD, flat comments, `commentCount` maintained transactionally |
| `src/services/email/index.ts` | 22 | `sendOtpEmail()` — the one seam for OTP delivery |
| `src/services/email/console.provider.ts` | 20 | Prints the OTP in a boxed banner |
| `src/services/email/resend.provider.ts` | 45 | Resend HTTP API; inert until `EMAIL_PROVIDER=resend` |
| `src/services/email/types.ts` | 11 | `EmailProvider` interface |

### Middleware

| File | Lines | Purpose |
|---|---|---|
| `src/middleware/auth.ts` | 75 | `requireAuth` (verifies JWT **and re-reads the user row every request**, so a ban takes effect immediately), `requireVerified`, `currentUser`, `requestContext` |
| `src/middleware/validate.ts` | 52 | Zod validation writing to `req.validated` — **Express 5 makes `req.query` a getter, so it cannot be reassigned** |
| `src/middleware/rateLimit.ts` | 60 | Five buckets. OTP request/verify are keyed by **email + IP** so neither one address nor one IP can be used to lock others out |
| `src/middleware/error.ts` | 92 | Central handler. Translates Prisma error codes (P2002→409, P2003→400, P2025→404), hides stacks in production |
| `src/middleware/requestId.ts` | 10 | Assigns/propagates `x-request-id` |

### Routes (thin — validation, auth guard, delegate, respond)

| File | Lines | Purpose |
|---|---|---|
| `src/routes/auth.routes.ts` | 96 | `/config`, `/otp/request`, `/otp/verify`, `/google`, `/refresh`, `/logout`, `/logout-all`, `/me` |
| `src/routes/post.routes.ts` | 128 | Feed CRUD and comments. `postRouter.use(requireAuth)` guards the whole router |
| `src/routes/university.routes.ts` | 45 | Public `/universities` (the signup form needs it before any token exists) and `/meta/categories` |

### Helpers

| File | Lines | Purpose |
|---|---|---|
| `src/lib/errors.ts` | 49 | `ApiError` with typed codes and factory methods |
| `src/lib/jwt.ts` | 59 | Access-token signing/verification; opaque refresh-token generation and SHA-256 hashing |
| `src/lib/otp.ts` | 22 | `crypto.randomInt` code generation, bcrypt hash/compare |
| `src/lib/cursor.ts` | 32 | base64url encode/decode of `createdAt|id` keyset cursors |
| `src/lib/serializers.ts` | 89 | The **only** place where database rows become API JSON — keeps `email`, `codeHash`, `tokenHash` from ever leaking |
| `src/schemas/auth.schema.ts` | 37 | Zod request schemas for auth |
| `src/schemas/post.schema.ts` | 39 | Zod request schemas for posts/comments; category enum derived from the Prisma enum |

### Database and operational scripts

| File | Lines | Purpose |
|---|---|---|
| `prisma/schema.prisma` | 191 | The schema |
| `prisma/migrations/20260920222317_init/migration.sql` | 204 | The applied migration |
| `prisma/seed.ts` | 92 | Upserts SRMUH, the `UNAFFILIATED` placeholder, and 4 departments. Idempotent |
| `prisma/rls.sql` | 43 | Deny-by-default RLS + revokes from `anon`/`authenticated` |
| `scripts/apply-sql.cjs` | 104 | **Resumable statement-by-statement SQL applier** — the workaround for Prisma migrate being unusable here |
| `scripts/record-migration.cjs` | 98 | Writes `_prisma_migrations` bookkeeping manually |
| `scripts/db-doctor.cjs` | 50 | Connectivity probe for both URLs — **run this first when anything DB-related breaks** |
| `scripts/clean-test-data.cjs` | 48 | Removes smoke-test accounts and their content |
| `scripts/smoke-test.ts` | 254 | 37 assertions covering the entire P0 slice |

---

## 6. Mobile file inventory

`C:\Projects\AppDev\oxiq\SRM_SocialNetwork\` — ~4,449 lines.

### Data and integration layer (all new)

| File | Lines | Purpose |
|---|---|---|
| `lib/api.ts` | 300 | Typed client for every endpoint, `ApiError`, and **single-flight 401 refresh** |
| `lib/config.ts` | 42 | Derives the API host from Expo's Metro host; Android emulator → `10.0.2.2`; iOS sim → `localhost`; polling interval constant |
| `lib/storage.ts` | 70 | expo-secure-store on native, localStorage fallback on web, every access try/caught |
| `lib/queryClient.ts` | 33 | React Query client and the **query key factory** — always use it, never hand-write keys |
| `lib/format.ts` | 99 | `timeAgo`, category labels/colors, role labels, `isVerified`, `initials` |
| `context/AuthContext.tsx` | 149 | Session state machine (`loading`/`signedOut`/`signedIn`), cold-start restore, sign-in, sign-out, expiry callback |
| `hooks/useFeed.ts` | 66 | `useFeed` infinite query, `useCreatePost`, `useDeletePost` |
| `hooks/useComments.ts` | 63 | `usePost`, `useComments`, `useCreateComment`, `useDeleteComment` |
| `hooks/useMeta.ts` | 29 | `useCategories`, `useAuthConfig`, `useUniversities` |
| `hooks/useReactQueryNative.ts` | 19 | Binds React Query's focus manager to `AppState` so polling pauses when backgrounded |
| `types/index.ts` | 141 | Wire types mirroring API responses exactly |

### Screens

| File | Lines | Purpose |
|---|---|---|
| `app/_layout.tsx` | 90 | Providers (QueryClient → Auth → SafeArea) and the **auth routing guard** |
| `app/(auth)/sign-in.tsx` | 275 | Email entry; reveals the name field only when the server says the account is new; shows the resolved API URL for debugging |
| `app/(auth)/verify.tsx` | 264 | OTP boxes, auto-submit on completion, resend cooldown, tap-to-fill dev-code banner |
| `app/(tabs)/index.tsx` | 268 | Feed: category chips from the API, infinite scroll, pull-to-refresh, verification banner |
| `app/(tabs)/explore.tsx` | 185 | Server-side category filter + client-side text filter over loaded pages, honestly labelled |
| `app/(tabs)/notifications.tsx` | 148 | Real reply activity on your own posts; states plainly that push/mentions/DMs are not built |
| `app/(tabs)/profile.tsx` | 272 | Real profile fields, your posts, sign-out |
| `app/comments.tsx` | 321 | Post detail + flat comments + composer |
| `app/create-post.tsx` | 264 | Category picker, optional title, body, tags |

### Components

`Avatar.tsx` (initials fallback — the API makes `avatarUrl` nullable), `AuthorHeader.tsx`,
`PostCard.tsx`, `InteractionButtons.tsx`, `StateViews.tsx` (Loading/Empty/Error, with a
dedicated offline message), `GoogleSignInButton.tsx` (split gate/button),
`BottomNavBar.tsx`, `FilterChip.tsx`, `SearchBar.tsx`, `TagPill.tsx`.

### Deleted (recoverable from mobile commit `2854177`)

`store/useAppStore.ts` (545 lines of mock data), `components/StoriesBar.tsx`,
`components/BannerCard.tsx`, `components/EditScreenInfo.tsx`, `app/modal.tsx`,
`app/edit-skills.tsx`, `app/symposium-registration.tsx`, `app/lab-opening/[id].tsx`,
`app/team-recruitment/[id].tsx`, `app/(tabs)/messages.tsx`.

---

## 7. Live database state

Supabase, PostgreSQL 17.6, region `ap-southeast-1`.

| Table | Rows | Notes |
|---|---|---|
| `universities` | 2 | SRMUH + the `UNAFFILIATED` placeholder |
| `departments` | 4 | CSE, ECE, IT, MECH |
| `users` | 1 | The real test account created from the Android app |
| `otp_codes` | 1 | Consumed |
| `refresh_tokens` | 1 | Active |
| `posts` | 1 | "First post" |
| `comments` | 1 | "Haha" |

Seeded verification rules:

| Email domain | Result |
|---|---|
| `stu.srmuniversity.ac.in` | `VERIFIED_STUDENT` at SRMUH |
| `srmuniversity.ac.in` | `VERIFIED_FACULTY` at SRMUH |
| anything else | `PENDING_MANUAL_VERIFICATION`, attached to `UNAFFILIATED` |

> The faculty domain was an assumption, not confirmed by the user. If SRMUH staff use a
> different address format, change `SEED_FACULTY_DOMAINS` in `Backend/.env` and re-run
> `npm run db:seed` (every write is an upsert, so repeating is safe).

---

## 8. Critical constraints — read before touching the database

### Prisma's migration engine cannot talk to this database

Supabase exposes only a connection pooler. Prisma's Rust migration engine cannot hold a
connection through it. Every variant was tried:

| Attempt | Result |
|---|---|
| `prisma migrate dev` via transaction pooler (6543) | `P1017 Server has closed the connection` |
| `prisma migrate dev` via session pooler (5432) | `P1017`, schema left half-applied |
| `prisma migrate resolve --applied` | `Timed out trying to acquire a postgres advisory lock` |
| `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true prisma migrate resolve` | `P1017` |
| Plain `pg` client, 15 sequential queries | **OK** |
| Prisma **Client** via adapter-pg, reads and writes | **OK** |

So the query path is healthy — only the migration engine fails.

**The half-applied first run created all 7 tables and 5 enums but ZERO of 8 foreign keys.**
That is a silent partial failure; a casual glance at the table list looks fine. Always
verify constraint counts after a migration, not just table names.

**The workflow that works** (also in `Backend/DATABASE.md`):

```bash
# 1. generate SQL without touching the database
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma --script \
  > prisma/migrations/<timestamp>_<name>/migration.sql
# 2. apply it (resumable, reconnects, "already exists" counts as success)
npm run db:apply prisma/migrations/<timestamp>_<name>/migration.sql
# 3. record it
npm run db:record
# 4. regenerate the client
npm run prisma:generate
```

Use `--whole` for files containing `DO $$ ... $$` blocks.

### Use the session pooler (5432), never the transaction pooler (6543)

PgBouncer's transaction mode does not support the prepared statements Prisma issues. The
supplied URL originally pointed at 6543 and every Prisma write failed. Both `DATABASE_URL`
and `DIRECT_URL` now point at **5432**.

### Connections drop intermittently even on the session pooler

The seed failed twice with `Connection terminated unexpectedly` partway through, then
succeeded unchanged on the third attempt. Not deterministic. `src/db/prisma.ts` mitigates
it. If you see this, run `npm run db:doctor` before assuming your code is wrong, and retry
before debugging.

### Other gotchas already paid for

- **Express 5** makes `req.query` a getter — validated output goes on `req.validated`.
- **Prisma 7** needs a driver adapter and generates to `src/generated/prisma`.
- **TypeScript 7** removed `moduleResolution: node10`; the backend uses `"module": "node18"`.
- **bcryptjs, not bcrypt** — pure JS, no native build toolchain needed on Windows.
- **expo-auth-session** validates client IDs when the hook runs; never call it before a
  feature-flag check.
- **expo-router typed routes** are generated from the route tree. After adding or removing a
  route, `npx tsc --noEmit` reports phantom errors until Metro regenerates `.expo/types`.
  Start the dev server once to refresh them.
- The user's pasted `DATABASE_URL` had a **leading space**; `.env` values are now trimmed.

---

## 9. Environment variables

Names only — never commit real values. `Backend/.env.example` and
`SRM_SocialNetwork/.env.example` are the templates.

**Backend/.env** — `NODE_ENV`, `PORT`, `API_PREFIX`, `TRUST_PROXY`, `CORS_ORIGINS`,
`DATABASE_URL`, `DIRECT_URL`, `DB_POOL_MAX`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
`JWT_ISSUER`, `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS`, `OTP_LENGTH`,
`OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`,
`OTP_EXPOSE_IN_RESPONSE`, `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`,
`GOOGLE_AUTH_ENABLED`, `GOOGLE_CLIENT_IDS`, `SEED_UNIVERSITY_NAME`,
`SEED_UNIVERSITY_SHORTNAME`, `SEED_STUDENT_DOMAINS`, `SEED_FACULTY_DOMAINS`.

**SRM_SocialNetwork/.env** — all optional: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_PREFIX`,
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`,
`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. The API URL is auto-detected in local development.

> `OTP_EXPOSE_IN_RESPONSE=true` returns the OTP in the API response for local testing. It is
> force-disabled whenever `NODE_ENV=production`. **Set `NODE_ENV=production` before any
> real deployment** or verification codes will be handed to anyone who asks.

---

## 10. How to run

```bash
# terminal 1 — API
cd C:\Projects\AppDev\oxiq\Backend
npm install
npm run dev                  # tsx watch; do NOT use nodemon, and there is no server.js

# terminal 2 — mobile app
cd C:\Projects\AppDev\oxiq\SRM_SocialNetwork
npm install
npm start
```

The app auto-detects the API host from Metro, so a physical phone on the same Wi-Fi works
without configuration. The sign-in screen prints the resolved API URL. If the phone cannot
reach the API, it is Windows Firewall on port 4000, not the app.

Verification commands: `npm run smoke` (backend, server must be running),
`npx tsc --noEmit` (both), `npm run db:doctor` (backend).

---

## 11. Explicitly NOT built

Do not assume these exist; do not fake them in the UI.

**No endpoint, and intentionally absent from the UI:** likes and saves (`likeCount` exists
in the schema but nothing writes it), direct messaging, notifications/push/mentions,
full-text search, follows, user profiles other than your own.

**Out of scope per the original brief:** projects/hackathons, clubs/events, mentorship,
resource vault, opportunity board, AI features, moderation/admin panel, realtime
websockets, **file/image/video upload of any kind**, nested comment replies, and password
login (this app is OTP + Google only — there is no password field anywhere, by design).

---

## 12. Next steps, in priority order

1. **Write `IMPLEMENTATION_REPORT.md`** at `Backend/`. This is an outstanding required
   deliverable from the original brief. It needs: overview, architecture decisions, a
   chronological implementation log, errors and difficulties encountered with how each was
   resolved, a Mermaid data-flow diagram, control flow, dependency list with justification,
   how to run, and known limitations. Section 4 and section 8 of this file contain the
   substance; `Working.pdf` contains the diagrams.

2. **Confirm the faculty email domain** with the user and correct `SEED_FACULTY_DOMAINS`.

3. **Decide on likes.** Either add `POST/DELETE /posts/:id/like` with a `post_likes` join
   table (and restore the heart button), or delete `likeCount` from the schema. Right now it
   is a column that can only ever be zero.

4. **Google OAuth**: create the Google Cloud OAuth client, set `GOOGLE_CLIENT_IDS` and
   `GOOGLE_AUTH_ENABLED=true` on the server plus `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` in
   the app. The code is finished on both sides; only credentials are missing. Register the
   redirect URI against the `srmsocialnetwork` scheme.

5. **Real OTP email**: set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`. The provider is
   already written. Then set `OTP_EXPOSE_IN_RESPONSE=false`.

6. **Automated tests.** There is a smoke suite but no unit tests. The highest-value targets
   are `verification.service.ts` (the domain policy) and `session.service.ts` (rotation and
   reuse detection).

7. Then, and only then, new features — the next most valuable being image upload
   (Supabase Storage) or nested comment replies (`parent_comment_id` was deliberately
   omitted from the `comments` table and would need a migration).

---

## 13. Conventions to follow

- **Business logic in `src/services/`**, not in route handlers. Routes validate, guard,
  delegate, respond.
- **Every route input validated with zod** via the `validate()` middleware.
- **All database rows pass through `src/lib/serializers.ts`** before becoming JSON. Never
  return a Prisma model directly — that is what keeps `email`, `codeHash` and `tokenHash`
  from leaking.
- **Throw `ApiError`**; let the central error handler format the response.
- **Mobile: never hand-write React Query keys** — use the `queryKeys` factory.
- **Mobile: no mock data, ever.** If there is no endpoint, render an honest empty state.
- Match existing style: backend uses double quotes, the mobile app uses single quotes. Both
  are strict TypeScript with no `any` escapes in new code.
- Commit messages: imperative subject, blank line, body explaining *why*.
- Prefer verifying against the running system over assuming.
