# UniConnect — Pre-Launch Assessment

**Date:** 20 October 2026 · **Commit:** `bd12a6b` on `main` · **Author:** Claude (session assessment)

This is the readiness view: what is proven, what is assumed, and what to do in which order.

It is **not** a load test. That is `Testing.md`, which answers *"will it hold 400 users?"* with real
k6 runs — and answers it well. This document answers the different and larger question:
**is the app ready to be put in front of real people?** Where the two overlap, this one defers to
`Testing.md` and says so.

---

## 1. Verdict

**The capacity question is settled. The readiness question is not.**

`Testing.md` establishes roughly **400–500 concurrent users on one Railway instance**, conditional
on three things (section 3 below). For a 200–300 user campus launch that is comfortable headroom —
and note that 300 *registered* users is nowhere near 300 *concurrent* ones.

So capacity is not what should worry you. Two other things should:

1. **Email.** Every single signup depends on one OTP message arriving in a university inbox. This
   path has never been tested at any scale, and there are two independent ways it fails.
2. **A large share of this app has never been seen working by a real person on a real phone.**
   Progress.md's own status table marks **eight** features "built, not seen". That is the real debt,
   and it is invisible in any load test, because load tests exercise endpoints, not experiences.

**Recommendation: do not launch tomorrow.** Nothing here is broken, but too much is unverified, and
the holiday gives you a free window to fix exactly that. Launch when section 6 is worked through.

---

## 2. Risks, ranked

| # | Risk | Why it matters | Status |
|---|---|---|---|
| 1 | **OTP email deliverability** | Sending from a `@gmail.com` address to `@stu.srmuniversity.ac.in` inboxes. University spam filters treat consumer-domain senders harshly. If the code does not arrive, nobody signs up and no other problem matters | **Open.** Flagged in Progress.md's own phase-14 follow-up (b) |
| 2 | **Email quota** | Brevo's free tier is ~300/day. `Testing.md` budgets **2–3 messages per user on day one** (signup, resend, second device). 300 users could need 600–900 | **Open.** Confirm the plan and the live provider |
| 3 | **Railway region** | `Testing.md`'s verdict is conditional on the API running in Singapore beside Supabase. At just 10 ms of separation, p95 passes 10 s and signups return 500 | **Unverified.** One setting; check it first |
| 4 | **Eight features never seen working** | Push notifications, the library on a phone, banners, promotions, notices, the society page, clubs in search, scheduled push. All "built, tested, not seen" | **Open.** See section 4 |
| 5 | **Launch config not set** | The fixes are deployed but dormant: defaults are unchanged by design | **Open.** See section 3 |
| 6 | **Backend smoke suites never run** | `Backend/.env` points at the production database, so neither I nor your friend could run them. That gap now spans both change sets on `main` | **Open.** Needs a throwaway DB, as `Testing.md` used |

---

## 3. Configuration to set before launch

The server fixes on `main` ship with **defaults unchanged**, so deploying them alters nothing until
these are set. That is deliberate — it makes the deploy safe and the rollback trivial — but it also
means deploying is not the same as fixing.

| Variable | Set to | Why |
|---|---|---|
| Railway region | **Singapore (asia-southeast1)** | The single biggest risk. `Testing.md` is NO-GO without it |
| `DB_POOL_MAX` | `10` | Default is 5. A feed request makes 16 DB round trips; at 400 users that is ~1,000 statements/sec, and a pool of 5 queues badly. First confirm the Supabase pooler allows it, minus what the admin app uses |
| `OTP_IP_LIMIT` | `1000` | Default 40 per IP per 15 min. A campus NAT is one IP, so the default caps you at 40 signups per quarter hour |
| `NODE_ENV` | `production` | Forces `OTP_EXPOSE_IN_RESPONSE` off. Without it, verification codes are returned in the API response to anyone who asks |
| `OTP_BCRYPT_ROUNDS` | `8` *(your call)* | See section 7 |

Also worth setting, unrelated to load:

- `EXCLUTCH_MONGODB_URI`, `LIBRARY_MONGODB_URI` and the four `GOOGLE_DRIVE_*` values — without them
  the UniLearn shelves show "not configured" on a build that advertises them.
- `PUBLIC_BASE_URL` — without it, phase 30's share links emit `uniconnect://`, which chat apps do
  not make tappable.
- `EXPO_PUBLIC_ADMIN_URL` — without it, all admin-managed content is simply off (a supported state).

---

## 4. The thing most likely to be underestimated

Progress.md's status table marks these as built and working, and **none has been seen by a user**:

| Feature | Phase | State |
|---|---|---|
| Push notifications | 17, 18 | Built; **never delivered to a real device** |
| iOS push | 20 | Config complete; **never built or run at all** |
| Admin-managed content | 19 | "Built, not live for anyone" |
| Banners & promotions placement | 21 | "Built, tested, not seen in a feed" |
| Notices | 22 | "Built and tested, not seen in a feed" |
| Scheduled push | 22 | "Built and tested, **never fired**" |
| Clubs in Home search | 23 | "Built and tested, not seen on screen" |
| Society page | 24, 26 | "Built, not seen on screen" |

Six of these depend on the **admin dashboard being hosted**, which it is not. That single deployment
unblocks most of this list.

A load test cannot find problems here, because these are not capacity problems. They are
"does it actually work" problems, and the only instrument that detects them is a real phone.

---

## 5. What is proven, and what is assumed

Being explicit about this matters more than any single finding.

| Area | Evidence |
|---|---|
| Capacity to ~400–500 concurrent | **Proven.** k6, 35-minute sustained runs, CPU profiles — `Testing.md` |
| Campus-NAT rate limiting | **Proven fixed.** 40/40 forced logouts → 0 |
| App builds and runs on Android | **Proven.** `gradlew assembleDebug` succeeds; walked on a Pixel 9a emulator, zero fatal exceptions |
| Type-safety across both projects | **Proven.** `tsc --noEmit` clean; 78/78 app tests; backend builds |
| The library, profile and feed screens render | **Proven on an emulator**, against the live API |
| OTP email actually arriving | **Assumed.** Never tested |
| Push arriving on a device | **Assumed.** Never tested |
| Behaviour on a real phone on mobile data | **Assumed.** Only an emulator on Wi-Fi |
| Backend smoke suites pass on current `main` | **Unknown.** Never run — production DB |
| Railway ↔ Supabase latency | **Unknown.** Not visible from the repo |
| iOS, anything | **Unknown.** Never built |

---

## 6. Launch-ready sequence

Ordered by dependency, not by effort.

**1. Fix email.** Verify a real domain in Brevo and send from it; confirm the quota covers 2–3
messages per user. Then send one real OTP to one real `@stu.srmuniversity.ac.in` address and
confirm it lands in the inbox, not spam. Nothing else is worth doing until this works.

**2. Check the Railway region.** One setting. Decides whether `Testing.md`'s verdict applies at all.

**3. Host the admin dashboard.** Now its own repository
(`github.com/sanskar-srm/UniConnect_Admin`). Unblocks six of the eight unverified features.

**4. Set the configuration** in section 3, and deploy `main`.

**5. Do a full rehearsal on a real phone.** Install a release build and go end to end: signup with a
real university address → OTP arrives → register → post → comment → chat with a second account →
**receive a push notification** → open a shared library link. This is the step that converts eight
"built" entries into "verified", and it is the most valuable hours available to you right now.

**6. Host the legal pages.** Privacy Policy, Terms and an account-deletion page on a public URL.
Play Store requires the deletion URL and both stores require the policy URL — and a web launch needs
them too, so this is on the critical path either way.

**7. Stagger the launch.** Announce to ~50 users, watch Railway CPU and Supabase connections for an
hour, then open up. You have no production load data at all; one hour of real traffic teaches more
than another day of estimating.

---

## 7. Decisions only you can make

**`OTP_BCRYPT_ROUNDS` 10 → 8.** Quadruples signup burst capacity (p95 6.6 s → 110 ms when 400 users
arrive within a minute). `Testing.md` argues honestly that a 6-digit code falls to a GPU from a
database dump at *either* cost, so bcrypt buys little here. Given the 10-minute TTL and 5-attempt
cap, 8 is defensible — but it is a security trade-off, so make it consciously and write it down.

**`JWT_REFRESH_SECRET` is required and never read.** `Backend/src/config/env.ts:19` refuses to start
without 32+ characters, but no module reads it: refresh tokens are opaque and SHA-256 hashed, not
JWTs. Removing it relaxes a start-up check that currently catches a half-filled `.env`, so it is a
behaviour change either way. Left alone.

**Two unused dependencies remain** — `@expo/vector-icons` and `postcss`. No source imports either,
but both are plausible transitive requirements (`postcss` is a Tailwind peer). Removing them would
be cosmetic and is not obviously safe.

**App-side refresh handling.** `SRM_SocialNetwork/lib/api.ts` signs the user out on *any* non-2xx
from `/auth/refresh`, including 429 and 5xx. The server-side fix covers launch, but the app should
only clear a session on 401/403. Needs a release.

**Polling while the socket is connected.** The app polls four endpoints every 30 s even when the
realtime socket is live, roughly doubling baseline load per idle user. Needs a release.

---

## 8. On launching a PWA first

**Worth doing, but for a different reason than usual.**

Neither store is actually available to you right now. iOS has no Apple Developer account, `ios/` has
never been generated, and `expo prebuild -p ios` cannot run on Windows. Play needs hosted legal
pages that do not yet exist, plus review time. So the comparison is not "PWA versus stores" — it is
**web in days versus nothing for weeks**.

**The web build already works.** `app.json` sets `"output": "static"`, the export emits **39 routes**
cleanly, and web fallbacks are already threaded through the code (`storage.ts` falls back to
localStorage, `confirm.ts` to `window.confirm`, plus `photoUpload.ts` and the keyboard wrapper).
Progress.md's verification method for half the phases *was* the web build. This is not a port.

**What it costs:**

- **No push notifications.** `lib/push.ts:25` returns null off-native, so web degrades safely rather
  than crashing — but phases 17–20 and 27 are almost entirely notification work, and on web none of
  it exists. For a social app that removes the re-engagement loop. Web Push is possible (Chrome on
  Android; iOS Safari only for home-screen-installed PWAs) but is **unimplemented**, and would need
  a service worker, VAPID keys and a second server path, since `push.service.ts` speaks Expo Push.
- **It is not a PWA yet.** The export has **no manifest and no service worker**; Expo stopped
  generating them. Install and offline do not work until those are written.
- **5.4 MB JS bundle** (~1.3 MB gzipped) — a slow first paint on campus mobile data.
- **Refresh tokens live in `localStorage`** on web, which is XSS-exposed in a way the native
  keystore is not.

**Suggested shape:** ship the plain web app first and skip the service worker. It covers iPhone users
who are otherwise months away, costs no store review, and the legal pages it needs are required for
Play anyway. Add manifest, service worker and web push later, only if web traffic justifies them.

**The one case against:** if the notification loop is what makes this product work, a push-less web
launch burns your first impression. Then spend the week on the Play blockers instead, since Android
is where your users are and push works there.

---

## 9. Repository state as of this document

- **`main` is at `bd12a6b`**, 19 commits ahead of where this session started. It carries the
  dead-code audit, three app features, your friend's pre-launch fixes, and the documentation.
- **The admin dashboard left this repository** on 20 Oct 2026 for
  `github.com/sanskar-srm/UniConnect_Admin`. It had never been committed anywhere before that —
  19,520 lines on a single disk. Nothing about how it works changed; it shares no code with the app
  and is reached over HTTP. It does still share the Postgres, so its connections count against the
  same pooler budget sized in section 3.
- **The uploads Mongo cluster** was paused and is now back. `GET /library/uploads/mine` returns 200.
- **Known cosmetic bug:** an error toast with no text covers the floating tab bar and swallows taps
  on it until dismissed. Reproducible with the admin server down. Worth a look in `lib/toast.ts`.

---

## 10. What this assessment could not check

Stated plainly, because a readiness document that hides its own gaps is worse than none.

- **No production environment was visible.** Railway region, plan, CPU, and the real Railway↔Supabase
  latency are all unknown from the repository.
- **The backend smoke suites were not run**, by me or by your friend, for the same reason: the only
  `.env` available points at the live database.
- **No real email was sent**, and no real push notification was delivered.
- **Everything observed on a device was an emulator** on Wi-Fi, never a physical phone on mobile data.
- **iOS was not examined** beyond confirming it has never been built.
- **The admin dashboard was not load-tested.** The app calls it on every open, and its capacity is
  unknown — `Testing.md` flags the same gap.
