# UniConnect — Launch Load-Test Report

**Question:** Can the app survive a burst of 200–400 concurrent users at launch: 0 → 400 users within 1–5 minutes, typical flows (signup/login, reads, writes), and 30+ minutes of sustained load?

**Date:** 20 Oct 2026 · **Scope:** `Backend/` (Express 5 + Prisma 7 + Postgres/Supabase) and `SRM_SocialNetwork/` (Expo app) · **Commit tested:** `0d2e24f` + the fixes in section 6

---

## 1. Verdict

### GO WITH FIXES, as long as the API runs in Singapore

**Estimated safe capacity: about 400–500 concurrent users on one Railway instance.** That needs three things:

1. The server fixes in section 6 are deployed.
2. The Railway service runs in the **same region as Supabase (Singapore, ap-southeast-1)**.
3. `DB_POOL_MAX=10` is set. `OTP_BCRYPT_ROUNDS=8` is strongly recommended if all users might arrive within about one minute.

**If Railway runs in any other region, the verdict is NO-GO.** With just 10 ms between API and database, 400 users already push p95 latency above 10 seconds and signups start failing.

The code had three launch-breaking problems, now fixed:

- **Mass logouts.** Users sharing one IP (campus Wi-Fi) would have been **signed out en masse about 15 minutes after launch**. Token refresh was limited per IP, and the app signs the user out whenever a refresh fails.
- **Signup cap.** Only **40 signups per IP were allowed per 15 minutes**.
- **Shared write limit.** Everyone behind one IP shared **20 posts/comments per minute**.

---

## 2. System map

| Area | What it is |
|---|---|
| API | Node 22, Express 5, TypeScript, **single process / single instance** on Railway (no Dockerfile or Railway config in the repo; the docs say Railway) |
| Database | Supabase Postgres 17.6, ap-southeast-1, **session pooler** on port 5432; Prisma 7 with `@prisma/adapter-pg`; node-postgres pool `DB_POOL_MAX` (default **5**) |
| Cache | None |
| Queues | None; push notifications and expiry sweeps run in-process |
| Realtime | WebSocket hub inside the API process (`Backend/src/realtime/hub.ts`), state in memory |
| Rate limiting | `express-rate-limit`, **in memory** (single instance) |
| Auth | Email OTP (bcryptjs-hashed codes), JWT access token (15 min) plus a rotating refresh token (30 days); Google sign-in is off |
| File storage | Cloudinary (profile and post photos); Google Drive (library PDF uploads) |
| Third parties | Email (console / Resend / Brevo / Gmail), Expo Push, Cloudinary, MongoDB (read-only library), Google Drive, a separate admin-dashboard server (not in this repo) |
| Client | Expo app; React Query, polling every 30 s (feed, unread count, connection requests), WebSocket for chat |

**Top 5 critical flows tested**

1. Signup / login: `POST /auth/otp/request` → `POST /auth/otp/verify` → `PUT /users/me/profile` → app boot (`/auth/me`, `/meta/*`)
2. Polling (every 30 s per user): `GET /posts` (feed), `/notifications/unread-count`, `/connections/requests`, `/conversations`
3. Reading: post detail and comments, the UniLearn feed, user search
4. Writing: create post, like, comment
5. Session upkeep: `POST /auth/refresh` (about every 15 min per user) and the realtime WebSocket

---

## 3. Test method

- **Never production.** `Backend/.env` points at the live Supabase database, so every test ran against a **throwaway Postgres 17 Docker container** built with the same 11 migrations, RLS and seed, plus Supabase role and `extensions` shims. A wrapper script refused to start if `DATABASE_URL` was not the local container.
- **Third parties off or mocked.** Cloudinary off, email to the console, push disabled, MongoDB and Drive unset.
- **API** built and run like production: `tsc` → `node dist/index.js`, with `TRUST_PROXY=true` so each virtual user could have its own client IP.
- **Load generator:** k6 v1.3.0, native Windows binary. The first run used k6 in Docker and was discarded; see the note below.
- **Virtual user model:** each user signs up through the real OTP flow, registers a profile, then loops like the app does. It polls 4 endpoints every 30 s and makes one action every 4–12 s: open post + comments 38%, like 27%, comment 12%, post 8%, UniLearn feed 8%, search 7%. On a 401 it refreshes once, and a failed refresh counts as a **forced logout**, exactly as `SRM_SocialNetwork/lib/api.ts` does. That works out to about 0.29 requests/s per user, roughly 1.5–2× a real user, so it's a safety margin.
- **Measured:** p50/p95/p99, error and 429 rates, throughput, API CPU and memory (sampled every 5 s), active DB connections, `pg_stat_statements`, and V8 CPU profiles from the inspector.
- **DB latency** simulated with `tc netem` on the database container.

> **Run 1 was discarded.** In the first ramp, the test script didn't send a branch for the ENGG department (branches only come from `/universities/:id/departments`), so about a quarter of users failed registration and retried in a loop, about 2,000 extra signups. That artificially inflated CPU and errors. The script was fixed and every result below comes from clean runs.

---

## 4. Test results

| # | Test | Users | p50 | p95 | p99 | Errors | Bottleneck |
|---|---|---|---|---|---|---|---|
| 2 | Original code, ramp, no DB latency | 50 | 9 ms | 20 ms | 31 ms | 0% | – |
| | | 200 | 10 ms | 21 ms | 31 ms | 0% | – |
| | | 200→400 ramp (200 signups/min) | 49 ms | 376 ms | 542 ms | 0.16% | CPU during signups (bcrypt) |
| | | 400 steady | 12 ms | 36 ms | 146 ms | 0.01% (11 connection resets) | keep-alive race |
| 3 | **Fixed code, 35 min sustained** (2 refresh cycles) | 400 | 11–12 ms | **28–29 ms** | 41–43 ms | **0%**; all 800/800 refreshes OK | none (CPU 54% of one core, memory flat at 347 MB) |
| 4a | **Campus NAT, original code** (100 users on one IP, 1-min tokens) | 100 | – | – | – | **66% failed; only 40/100 signed up; 40/40 forced logouts** | IP-keyed refresh and OTP limits |
| 4b | Campus NAT, fixed (refresh) | 100 | – | – | – | 100/100 signed up, 0 logouts; 564 write 429s | IP-keyed write limiter |
| 4c | Campus NAT, fixed (refresh + writes) | 100 | – | – | – | **100/100 signed up, 0 logouts, 0 rate-limit errors** | – |
| 5 | 10 ms DB latency, pool 5 | 400 | 7.8 s | **10.5 s** | 15.6 s | 500s on signup | pool starvation |
| 6 | 2 ms DB latency, pool 5 | 400 | 50 ms | 411 ms (1.96 s during ramp) | 1.87 s | 0% | pool queueing |
| 7 | 2 ms DB latency, **pool 10** | 400 | 25 ms | **53 ms** (259 ms during ramp) | 165 ms | 0% | – |
| 8a | All 400 within **1 minute**, bcrypt 10 rounds (2 ms, pool 10) | 400 | 2.3 s | **6.6 s** (5.2 s the next minute) | 9.5 s | 0% | CPU pinned by bcrypt |
| 8b | All 400 within **1 minute, bcrypt 8 rounds** (2 ms, pool 10) | 400 | 33 ms | **110 ms** | 163 ms | 0% | – |
| 9 | Breaking point 400→800→1,200 (2 ms, pool 10, bcrypt 10) | 400 / 800 / 1,200 | 3.6 / 17 / 30 s | 14 / 27 / 30 s | – | 0% / 21% / 63% (77% during ramp-down) | CPU; failed signups retry and add more bcrypt work |
| – | Realtime: 400 WebSockets during the ramp and sustained runs | 400 sockets | – | ready 734 ms | – | **0 drops** over 10–14 min | – |

### Signup steps during the 1-minute burst (test 8)

| Endpoint | p95 at bcrypt 10 | p95 at bcrypt 8 |
|---|---|---|
| `POST /auth/otp/request` | 5,466 ms | 107 ms |
| `POST /auth/otp/verify` | 9,694 ms | 182 ms |
| `PUT /users/me/profile` | 6,574 ms | 140 ms |

### Per-endpoint latency, sustained run (fixed code, 400 users, minutes 20–35)

| Endpoint | req/s | p50 | p95 | p99 |
|---|---|---|---|---|
| `GET /posts/:id` | 19.1 | 11 ms | 26 ms | 40 ms |
| `GET /posts/:id/comments` | 19.0 | 10 ms | 24 ms | 37 ms |
| `PUT /posts/:id/like` | 13.4 | 15 ms | 31 ms | 43 ms |
| `GET /posts` (feed) | 11.8 | 13 ms | 27 ms | 39 ms |
| `GET /notifications/unread-count` | 11.6 | 7 ms | 15 ms | 23 ms |
| `GET /connections/requests` | 11.6 | 9 ms | 21 ms | 33 ms |
| `GET /conversations` | 11.6 | 10 ms | 24 ms | 38 ms |
| `POST /posts/:id/comments` | 6.0 | 23 ms | 42 ms | 57 ms |
| `POST /posts` | 4.0 | 19 ms | 38 ms | 51 ms |
| `GET /users/search` | 3.6 | 11 ms | 21 ms | 32 ms |
| `POST /auth/refresh` | 2.1 | 12 ms | 24 ms | 32 ms |

### Resource usage (fixed code, 400 users)

| Metric | Value |
|---|---|
| API CPU, steady | 54% of one core on average, 70% max |
| API CPU, signup burst | 90–105% (pinned) |
| API memory | 347 MB plateau, back to about 140 MB after the load; 444 MB at 1,200 users. **No leak.** |
| Active DB connections | 1–4 of 5 (no latency); the DB was never the bottleneck locally |
| Slowest SQL statement | 3.8 ms; most take 0.01–0.3 ms |
| Throughput | about 116 requests/s at 400 users |

---

## 5. Breaking point and what fails first

**What fails first: a fast signup burst saturates the single Node.js thread.**

- **bcrypt cost.** Each signup runs one bcrypt hash and one compare at 10 rounds in pure JS (`bcryptjs`), measured at **58 ms + 58 ms of main-thread CPU**.
- **Profile evidence.** In the CPU profile taken during the burst, **bcryptjs was 31.5% of all samples, which is 59% of busy CPU**. At steady state with no signups there's no hot spot: about 50% idle, Prisma 11%, everything else small.
- **The tipping point.** Around 200 signups per minute keeps the CPU near 100%. At 400 per minute, latency climbs to seconds. In the breaking-point test, slow signups failed and retried, adding more bcrypt work, and **the server never recovered**: errors were still 77% during the ramp-down.
- **Bursts are what hurt.** At steady state, 400 users use only about 55% of a core. Bursts of new signups are the danger, not active users.

**Second limit: database round trips × pool size.** Production adds a network hop to Supabase that the local tests don't have:

| Request | SQL statements (each one is a round trip) |
|---|---|
| `GET /posts` (feed) | 16 |
| `POST /posts/:id/comments` | 16 |
| `PUT /posts/:id/like` | 10 |
| `GET /conversations` | 9 |
| `GET /connections/requests` | 8 |
| `GET /auth/me` | 8 |
| `GET /notifications/unread-count` | 4 (3 of them are the auth lookup) |

At 400 users that's about **1,000 statements per second**. A pool of 5 at 10 ms round trip can do about 500 per second, so the queue explodes. Prisma's transaction `maxWait` (2 s) then expires, and `POST /auth/otp/request` returns **500 "Unable to start a transaction in the given time"**: signups fail first. At 2 ms the default pool of 5 survives but queues (p95 411 ms); a pool of **10** brings it down to 53 ms.

**Breaking point (2 ms DB latency, pool 10, bcrypt 10):** degraded at 400 when they all arrived within a minute, and collapsed at about **800** concurrent users.

---

## 6. Fixes applied

Low-risk changes that keep existing behaviour. Typecheck passes. **Not committed.**

| File | Change | Why | Verified by |
|---|---|---|---|
| `Backend/src/middleware/rateLimit.ts`, `Backend/src/routes/auth.routes.ts` | New `refreshLimiter` on `POST /auth/refresh`: 30 per 15 min **per session** (refresh-token hash) instead of 30 per 15 min **per IP**. `authLimiter` still guards `/auth/google` | On a shared IP every user's refresh hit one bucket; a refused refresh signs the user out | Test 4: 40/40 forced logouts → 0 |
| `Backend/src/middleware/rateLimit.ts` | `writeLimiter` (posts, comments, groups; 20/min) keyed **per user**, like the other limiters in the file | Everyone behind one IP shared 20 writes a minute | Test 4b → 4c: 564 write 429s → 0 |
| `Backend/src/config/env.ts`, `Backend/src/middleware/rateLimit.ts` | `OTP_IP_LIMIT` env var for the per-IP OTP limit. **Default unchanged (40)** | Lets you raise it on launch day without a deploy | Test 4c with 1000: 100/100 signups |
| `Backend/src/config/env.ts`, `Backend/src/lib/otp.ts` | `OTP_BCRYPT_ROUNDS` env var. **Default unchanged (10).** Existing hashes keep verifying because bcrypt stores the cost inside the hash | Signup burst capacity is bcrypt-bound | Test 8: p95 6.6 s → 110 ms at 8 |
| `Backend/src/index.ts` | `server.keepAliveTimeout = 65 s`, `headersTimeout = 66 s` | Node's 5 s default is shorter than a proxy's idle timeout → connection resets / 502s | Test 2 had 11 resets; test 3 had 0 in 237,725 requests |
| `Backend/src/services/email/{brevo,resend,gmail}.provider.ts` | `AbortSignal.timeout(10_000)` on the send | The OTP request waits on the email send; a stalled provider would hang every signup | Code review (providers off in tests) |
| `Backend/.env.example` | Documents `OTP_IP_LIMIT` and `OTP_BCRYPT_ROUNDS` | – | – |

**Rollback:** server-only, no migrations, defaults unchanged. Redeploy the previous Railway deployment; env-var changes revert without a deploy.

**Not run:** the repo's `npm run smoke:*` suites. They read `Backend/.env`, which points at the **production** database.

---

## 7. Ranked issues

| # | file:line | Problem | Impact | Fix | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | `Backend/src/routes/auth.routes.ts:74`, `SRM_SocialNetwork/lib/api.ts:123` | Refresh limited per IP; the app signs the user out on **any** non-2xx refresh, including 429/5xx | Mass logout of campus-Wi-Fi users about 15 min in | Per-session limiter | S | **Fixed** (server side) |
| 2 | Railway region; `Backend/src/config/env.ts:16` | Default pool of 5; 4–16 round trips per request | p95 above 10 s and signups returning 500 at 10 ms latency | Same region as Supabase + `DB_POOL_MAX=10` | config | **Action needed** |
| 3 | `Backend/src/lib/otp.ts` | bcryptjs at 10 rounds on the main thread (about 116 ms per signup) | One-minute bursts saturate the CPU; the breaking point | `OTP_BCRYPT_ROUNDS=8` | config | **Configurable**; your call |
| 4 | `Backend/src/middleware/rateLimit.ts:50` | OTP limited to 40 per IP per 15 min | Campus launch: 40 signups per 15 min | `OTP_IP_LIMIT=1000` for launch | config | **Configurable** |
| 5 | `Backend/src/middleware/rateLimit.ts:90` | Write limiter keyed by IP | "You are posting too quickly" for users on campus Wi-Fi | Per-user key | S | **Fixed** |
| 6 | `Backend/src/index.ts:76` | 5 s keep-alive behind a proxy | Sporadic resets / 502s | 65 s keep-alive | S | **Fixed** |
| 7 | `Backend/src/services/email/*.provider.ts` | No timeout on the email send | A stalled provider hangs all signups | 10 s timeout | S | **Fixed** |
| 8 | `Backend/src/middleware/auth.ts:36` | Every authenticated request runs 3 queries (user + university + department) | Triples DB latency sensitivity; 3 of the 4 statements in the unread count | Join or cache in `requireAuth` | M | Open |
| 9 | `Backend/src/realtime/hub.ts:56`, the rate limiters | Realtime and rate-limit state live in memory | Can't run a second instance; only vertical scaling (one core) | Redis for limits + pub/sub | L | Open |
| 10 | `Backend/src/middleware/rateLimit.ts:121` | Signed-out requests limited to 300/min per IP | 400 signups from one IP within 1–2 min may brush it (about 4 signed-out calls each) | Monitor; make configurable if hit | S | Open (not tested at that scale on one IP) |
| 11 | `Backend/src/services/auth.service.ts:124-132` | The code is saved before the email is sent | A failed send locks the user out of resending for 60 s | Save after the send succeeds, or clear on failure | S | Open |
| 12 | `SRM_SocialNetwork/hooks/useNotifications.ts:24,44`, `useConnections.ts:79` | Polls every 30 s even while the WebSocket is connected | About doubles baseline load per idle user | Skip polling when connected | S | Open (needs an app release) |
| 13 | `Backend/src/app.ts:41` | No response compression | A 15-post feed page is 14.7 KB; bandwidth only | `compression` middleware | S | Optional |
| 14 | Admin dashboard server (`EXPO_PUBLIC_ADMIN_URL`) | Not in this repo; called on every app open | Unknown capacity | Load-test separately | – | Untested |

---

## 8. Riskier fixes for the owner to decide

1. **App: don't sign out on 429/5xx from `/auth/refresh`** (`SRM_SocialNetwork/lib/api.ts:123`). Only clear the session on 401/403. This needs an app release; the server fix covers launch.
2. **Replace bcrypt for OTPs with HMAC-SHA256 plus a server-side secret.** A 6-digit code can be brute-forced on a GPU in minutes from a database dump at either bcrypt cost, so bcrypt adds little here. An HMAC with a secret is stronger, because the dump alone isn't enough, and about 10,000× cheaper (0.004 ms vs 58 ms). It changes the stored format, so it needs a dual-verify migration.
3. **Cut `requireAuth` from 3 queries to 1** (relation join or a select of only the fields needed).
4. **Prepare for more than one instance:** Redis-backed rate limits and Redis pub/sub for the realtime hub.
5. **Stop polling while the realtime socket is connected.**

---

## 9. Launch-day checklist

### Infrastructure and scaling
- [ ] **Confirm the Railway service region is Singapore (asia-southeast1)**, next to Supabase ap-southeast-1. If not, move it before launch. This is the single biggest risk.
- [ ] Railway env vars:
  - `DB_POOL_MAX=10`. First confirm the Supabase pooler size (Database → Settings → Connection pooling) is at least 15, minus what the admin app and other clients use.
  - `OTP_IP_LIMIT=1000` (campus launch event).
  - `OTP_BCRYPT_ROUNDS=8` (recommended; your call).
  - `NODE_ENV=production`.
- [ ] Deploy the fixes in section 6.
- [ ] Keep **one replica** (realtime and rate limits live in memory). Give it at least 1 GB RAM and the fastest single-core CPU the plan offers; Node uses one core.
- [ ] Railway healthcheck path `/health`; restart policy "on failure".
- [ ] Supabase: make sure the project can't auto-pause; check the compute size and consider a temporary upgrade for launch day.

### Monitoring and alerts
- [ ] Railway: CPU above 80% sustained, memory, 5xx rate.
- [ ] Log searches: `Unable to start a transaction` (pool starvation), `Too many` (429s), `Database pool connection error`.
- [ ] Supabase dashboard: active connections, CPU.
- [ ] Email provider dashboard: daily send count against the quota.
- [ ] Watch the first 15–20 minutes after launch closely, when the first token refreshes happen.

### Rollback plan
- [ ] Note the current Railway deployment ID before deploying.
- [ ] Rollback = "Redeploy" on the previous deployment. No migrations are involved, and env-var changes revert without a deploy.
- [ ] If CPU pins during a signup burst: set `OTP_BCRYPT_ROUNDS=8` (takes effect on restart), and stagger the launch announcement.

### Third-party quotas
These figures are from memory; check your current plans.
- [ ] **Email:** confirm which provider production uses (the local `.env` uses `console`). Free tiers are roughly Brevo 300/day, Resend 100/day (3,000/month), Gmail about 500/day (consumer) or 2,000/day (Workspace). Plan for **2–3 OTP emails per user on day one** (signup, resends, re-login on another device) and upgrade before launch.
- [ ] **Cloudinary:** credits for about 400 profile photos plus post images. This path was disabled in the tests.
- [ ] **Expo Push:** no action expected at this scale.
- [ ] **Admin dashboard server:** confirm it's deployed and sized; the app calls it on every open.

---

## 10. Limits of this test

- Ran on a 16-core desktop. Railway vCPUs are likely slower per core, so treat the capacity numbers as an upper bound. The API only uses one core.
- The real Railway↔Supabase latency, Railway plan, region and CPU, and Supabase compute and pool size can't be seen from the repo.
- Photo uploads (Cloudinary), real email delivery, push, the MongoDB library and the admin server were not load-tested.
- All load came from one machine; client IPs were simulated through `X-Forwarded-For`.

---

## Appendix: reproducing the tests

Scripts are in the session scratchpad (`…\scratchpad\loadtest\`):

| File | Purpose |
|---|---|
| `k6/flows.js` | k6 user model; `PROFILE=ramp \| sustained \| nat \| latency \| burst \| break`, `SAME_IP=1` for the campus-NAT case |
| `withenv.sh` | Runs a command with only the load-test env; refuses any non-local `DATABASE_URL` |
| `loadtest.env` | Local DB, third parties off, email to the console |
| `analyze.cjs` | Per-stage and per-endpoint p50/p95/p99 and error breakdown from the k6 CSV |
| `monitor.ps1` | API CPU / memory / handles and Postgres connections every 5 s |
| `ws-test.cjs` | Opens and holds N authenticated realtime sockets |
| `cpuprof.cjs` | CPU profile from `node --inspect` over CDP |

Typical run:

```bash
# local throwaway DB (Postgres 17 + Supabase role / extensions shims), then:
TRUST_PROXY=true OVERRIDES="DB_POOL_MAX=10 OTP_BCRYPT_ROUNDS=8" ./withenv.sh node dist/index.js
k6 run -e PROFILE=burst -e BASE=http://127.0.0.1:4500/api/v1 --out csv=burst.csv k6/flows.js
node analyze.cjs burst.csv '[["ramp",60],["hold",240],["down",400]]'
# DB latency: docker exec <pg> tc qdisc add dev eth0 root netem delay 10ms
```
