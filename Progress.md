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
>    `npm run smoke:features`, `npm run smoke`, `npm run smoke:chat`, `npm run smoke:profile` and
>    `npx tsc --noEmit` are cheap and will tell you the truth.
>
> **The admin dashboard is no longer in this repository.** It moved to
> https://github.com/sanskar-srm/UniConnect_Admin on 20 October 2026 and is checked out beside
> this one at `C:\Projects\AppDev\UniConnect_Admin\`. Nothing about how it works changed - see
> section 2.
>
> Last updated: 25 October 2026 (phase 33: **Installable Progressive Web App (PWA)** - UniConnect converted into an installable PWA for desktop and mobile browsers using Expo Router static export with Metro; custom `app/+html.tsx` document template injecting PWA meta, theme color `#AD0020`, apple touch icons, and service-worker registration; `public/manifest.json` configured with standalone display mode and responsive orientation; high-resolution PNG icons (192, 512, maskable 192, maskable 512, and 180 apple-touch-icon) generated from `UniConnectIcon.png`; production-ready service worker `public/sw.js` with versioned cache (`uniconnect-pwa-v1`), network-first navigation with `/offline.html` fallback, cache-first for hashed static assets, and strict bypass for API/auth endpoints; clean `vercel.json` deployment rules. Native Android/iOS builds and configs 100% untouched. Export succeeds with 39 static routes, local preview returns 200 on all PWA endpoints, 78/78 tests pass, `tsc --noEmit` clean - see phase 33). Previously 20 October 2026 (phase 32: the library's **"+" moved to the bottom centre** like
> Home's, the profile gained **"Your uploads"** beside "Your posts" (new `GET /library/uploads/mine`),
> and an **admin can now remove any member's upload** - see phase 32). Previously 19 October 2026 (phase 31: **a dead-code and hardcoded-value audit** - 22 files,
> ~880 lines and 573 KB of unreachable scaffolding removed on branch `dead-code-audit`, one category
> per commit; no behaviour change, and five items left for the owner's decision incl. a required-but-
> never-read `JWT_REFRESH_SECRET`. No secrets, TODOs, commented-out code or mock data found anywhere
> in non-test source. **Verified on a native Android build** (20 Oct): `gradlew assembleDebug`
> succeeds, runs on a Pixel_9a emulator with zero fatal exceptions, and a follow-up dropped
> `expo-blur` / `expo-symbols` / `expo-status-bar` once autolinking could prove them unused - see
> phase 31). Earlier the same day (phase 29: **the library gains departments, courses and members' own
> uploads**. Filter Notes / PYQs by department and course as well as semester (the archive names
> neither, so both are read out of its free text against the university's real catalogue, and what
> cannot be read stays "Not labelled"). A member can **share a PDF**: it goes straight from the phone
> to this project's Google Drive folder through a resumable session, and the row describing it lands
> in **this project's own Mongo cluster** - Exclutch is still read-only. An upload is visible at once
> **without** the tick; **another member** has to vouch for it, and the uploader cannot vouch for
> their own. Uploading stays switched off (and the button hidden) until the three Google OAuth values
> are set: `npm run drive:auth`. smoke:library 68/68 - see phase 29). Earlier the same day (phase 28: **UniLearn's library** - two cards at the top of UniLearn,
> **Notes** and **PYQ's**, each opening its own screen with a **semester filter** and a **search**. The
> documents are read out of a separate, pre-existing MongoDB database (`Exclutch`), **read-only by
> instruction**: one module may talk to it, there is no POST route, and nothing in the API writes to it.
> That collection has **no semester field**, so a semester is read out of each upload's own text and the
> ones that name none are shown honestly as "Not labelled" with their own count. New
> `EXCLUTCH_MONGODB_URI` (empty = the endpoint answers 503 and the app shows an empty state). Both cards
> carry an animated icon. smoke:library 42/42 incl. HTTP, app 78/78 - see phase 28; **not seen on a phone
> yet**). Later the same day (phase 28a: both shelves show their documents as **cards, two to a row,
> with a Download button along the bottom**; and the **Supabase links are dead** - 23 of the 100
> documents point at a Supabase project that no longer exists (NXDOMAIN), with no other copy anywhere
> in the collection, so they now say **"File unavailable"**, cannot be tapped, and sort to the end
> instead of filling the first screen - see phase 28a). Previously 18 October 2026 (phase 26: **the society page finished** - phase 24 built it and
> left it showing only a name, a category, a description and some links, because that was all the
> dashboard collected. It now carries **what's on** (a society's own events, soonest first, "On
> now" while one is running), **when and where it meets**, and **how to reach it**. All admin-owned,
> so next week's event reaches students with no app release; new `admin_club_events` table and
> three columns on `admin_clubs`, created on the admin server's next restart. Events are filtered
> twice - the server keeps the payload small, the app keeps it honest while cached. App 78/78, admin
> smoke +24 checks (**not run**) - see phase 26 and `UniConnect_Admin/Admin_Progress.md` phase 5).
> Earlier the same day (phase 25: **a profile picture is no longer required**, and
> **every form warning names what is missing**. Members fed back that registration forced a photo
> upload, so there are now **two built-in avatars** (Male / Female) beside the upload button, with
> the initials behind both - picked by the member, never derived from their private `gender`. And
> the "some details need attention" message that left people hunting now says which fields, on
> this form and everywhere else that had a dead end: the greyed-out Post and Create buttons are
> tappable and explain themselves, and the API's own rejections name their fields instead of
> saying "Invalid request body". New column `users.avatarPreset`, migration
> `20261018000000_avatar_preset` - **not applied yet**. App 67/67 - see phase 25). Previously 17 October 2026 (phase 24: **a club page** at `/club/[id]`, laid out like a member's
> profile (cover, logo, name, description, links), opened by tapping a club in Home's search - which is
> now a compact row matching the people beside it rather than the full directory card. The directory's
> own cards open the same page, so both ways into a club land in one place. No request behind it: clubs
> are already in memory - see phase 24). Earlier the same day (phase 23: **clubs in the Home search bar** - it only ever searched
> people, so a club name found nothing. Matched locally from admin content already in memory (no new
> request), ranked name-first, capped at 3 and shown above the people results; the chat "+" and the
> group picker are deliberately untouched. Shared matcher in `lib/clubSearch.ts`, used by the Clubs
> directory too, so the two can never disagree. 49/49 app tests - see phase 23). Earlier the same day (phase 22: **Notices** - a new pinned surface the member
> **cannot dismiss**, text and/or image, and **each notice chooses UniLife, UniLearn or both**; it
> renders above banners, because a block nobody can close must not sit under one they can. Also:
> every **university option removed** from the dashboard (one university, so the choice was noise;
> the columns stay), **scheduled push notifications** as durable rows with a worker that claims them
> `FOR UPDATE SKIP LOCKED`, and the clubs-not-showing report traced to the same missing
> `EXPO_PUBLIC_ADMIN_URL` as phase 21. App 32/32, admin 46/46, admin smoke 111/111 - see phase 22
> and `UniConnect_Admin/Admin_Progress.md` phase 4). Earlier the same day (phase 21: **admin banners pinned and dismissible, promotions inside
> the feed** - banners now always render first, above the dashboard's `order`, each closable with an "x"
> remembered per device; promotions moved out of the feed header and are slotted **between posts** by
> priority, every 5 posts. The reported "added in the dashboard but invisible in the app" was
> `EXPO_PUBLIC_ADMIN_URL` being unset, so the app had no admin host at all; a `__DEV__`-only log now says
> so instead of failing silently. 22/22 tests - see phase 21). Earlier the same day (phase 20: **iOS push notifications** - the project stays on
> `expo-notifications` + Expo's push service, which talks to **APNs directly**; **Firebase is deliberately
> not used on iOS** and no `GoogleService-Info.plist` is needed. `UIBackgroundModes` and a
> build-profile-driven `aps-environment` were missing and are now set (new `app.config.js`); the iOS
> foreground banner already worked through `setNotificationHandler`, so **no Notifee was added**.
> `ios/` still does not exist - `expo prebuild -p ios` cannot run on Windows, so an iOS build needs EAS
> or a Mac, and **nothing iOS has ever run on a device** - see phase 20). Previously 18 October 2026 (phase 27: **one welcome notification, and no image on it** - sign-up showed
> two because Home and `PushProvider` each asked for permission and each then showed the welcome; Home no
> longer asks, and the welcome is single-flight. The image and its Android config plugin are gone - see
> phase 27; **needs a native rebuild** for the Android manifest to drop the large-icon meta-data).
> Previously 16 October 2026 (phase 19: **admin-managed content in the app** - banners, promotions,
> admin announcements and a clubs directory, served by the separate admin dashboard in `UniConnect_Admin/`;
> where each of them appears is a dashboard setting, so after this build an admin changes any of it
> **without a rebuild or a Play Store update**. Branch `Admin-Panel-Connection`; first automated tests in
> the mobile app; **not live until the admin server is hosted and one build ships with
> `EXPO_PUBLIC_ADMIN_URL` set** - see phase 19). Previously 15 October 2026 (phase 18f: **Activity kept 7 days** (hidden then deleted server-side, filtered
> client-side), **one splash** (native splash is now a blank background; the animated one shows the logo),
> **legal texts condensed**, guiding / debug text removed - see phase 18f). Earlier the same day (phase 18e: **notification permission on app open, welcome notification** -
> the system permission dialog is shown when the app opens (if never asked), a local "Welcome to UniConnect"
> notification with an image after sign-in / account creation, the Send-a-test-notification button removed -
> see phase 18e; **needs a native rebuild**). Previously 14 October 2026 (phase 18d: **push-token request loop fixed** - release builds re-registered the
> push token in an endless loop, flooding `PUT /push-tokens`; registration is now cached, single-flight and
> idempotent, permission asked once after sign-in, one master switch, per-user limiter ahead of the database,
> trust proxy on Railway - see phase 18d). Previously 13 October 2026 (phase 18: **notifications for everything** - Activity rows + pushes for
> comments, discussion replies, up-ranks, poll votes / quiz answers, meetup joins, declined join requests,
> members leaving a team and admin removal; pushes for accepted message requests and new groups; a Comments
> category; `scope=everything`; migration `20261013120000_notify_everything`). Earlier the same day (phase 17: **legal & privacy** - Privacy Policy, Terms, Data We Collect &
> Why, IP & Legal Notice in one `LegalDocumentScreen`; consent at sign-in + a consent gate with versioned
> records; minimum age raised to **18**; **account deletion requests** with re-authentication and an admin
> API; **push notifications** (expo-notifications + Expo push service, per-category preferences);
> `LEGAL_AUDIT.md`; migration `20261013000000_legal_privacy_push`. **Needs a native rebuild** for push - see
> phase 17). Previously 6 October 2026 (phase 16, branch `jitter-fixed`: **connections** (Connect / Request
> sent / Connected, 72-hour cooldown after a rejection, capped counts, mutual connections, feed badge,
> Connections filter, pinned new posts), **post expiry** (events, polls / quizzes, full teams - a
> database-driven sweeper), like notifications, Hackathon -> Host / Find Teammate, a date-time
> picker, graduation year removed, date of birth required for students, bio - see phase 16; migration
> `20261006000000_connections_expiry`). Previously 5 October 2026 (phase 15: Home scroll jitter
> fixed (FlatList plus controls floating over the feed), smoother filter sheet, bento post-type tiles,
> a real splash screen - see phase 15). Previously 4 October 2026 (phase 14: deployed - API on Railway from `main`, OTP email via
> Brevo, EAS build profiles; manual dark mode, silent background refresh, deleting single messages,
> stricter OTP rate limits - see phase 14). Previously 3 October 2026 (phase 13: admin role, deleting
> chats). Before that, 3 October 2026 (phase 12: UI redesign on branch `ui-redesign` - design system,
> light + dark theme, Inter, FlashList, expo-image, haptics, bottom sheet, toasts, logo; NEEDS A
> NATIVE REBUILD before this branch runs - see phase 12). Previously 29 September 2026 (phase 11:
> Home split into UniLife / UniLearn, photo posts on
> Cloudinary, meetups, anonymous confessions, teammate + hackathon join requests, UniLearn
> department filter, double-tap like, skeleton loading - see section 4, including an OPEN pooler
> issue). Previously 24 September 2026 (phase 10: domain-gated onboarding with Student / Faculty
> registration, likes, upranks + ranked feed, feed filter, polls, MCQ quizzes, faculty
> announcements + Activity notifications, profile links from comments, device-independent
> keyboard handling). Earlier: 23 September (profile setup, Faculty badge, Cloudinary photos).

---

## 1. What this project is

**UniConnect** — a verified-university academic social network. A student signs up with a
university email address, receives a one-time code, and once verified can post to and
comment on a feed scoped to their own university, search for other members, and message them
(1-to-1 via a message-request gate, or in groups) with realtime delivery. Nobody outside a
recognised university domain can post or message.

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

The same reasoning applies to **realtime**: users are not Supabase Auth users (the app issues
its own JWTs and has no Supabase client), so Supabase Realtime - which authorizes subscribers
via Supabase-Auth JWTs and RLS on `auth.uid()` - cannot be used without a second auth system.
Realtime is instead a WebSocket served by the Express process, authenticated with the app's
own access token. Where the database *can* enforce a rule regardless of role (uniqueness,
membership, shape), it does, via constraints and triggers - see section 8.

---

## 2. Repository layout

`C:\Projects\AppDev\oxiq\` is now **one git repository** (root commit `f88f63d`, "Initial
commit: UniConnect full stack"). The two per-folder repositories described in earlier versions
of this file no longer exist; the commit hashes quoted in section 4 refer to that old history.

```
C:\Projects\AppDev\
├─ oxiq\                      <- THIS repository
│  ├─ Progress.md             <- this file
│  ├─ Working.pdf             <- deep technical documentation
│  ├─ UniConnect_PRD.md       <- original product requirements
│  ├─ Backend\                <- the API server
│  └─ SRM_SocialNetwork\      <- the Expo mobile app
└─ UniConnect_Admin\          <- the admin dashboard: its OWN repository, no longer here
```

**The admin dashboard moved out on 20 October 2026.** Phase 19 built it, but it had never been
committed anywhere - 19,520 lines living on one disk. It now has its own repository,
**https://github.com/sanskar-srm/UniConnect_Admin**, checked out beside this one at
`C:\Projects\AppDev\UniConnect_Admin\`.

Nothing about how it works changed, because nothing ever coupled the two in code: it shares no
modules with the app (every mention of `Backend/` inside it is a comment, not an import), and the
app reaches it over HTTP through `EXPO_PUBLIC_ADMIN_URL`, which is an origin and not a path. What
it *does* still share is the **database** - it creates and owns only its own `admin_*` tables in
the same Supabase Postgres, so its connections still count against the same pooler budget as the
API. Its `.env` is gitignored and did not travel with the push; copy it or rebuild it from
`.env.example`.

> **Reading the older entries.** Phases 19-26 below were written while it lived here, so they
> quote paths like `UniConnect_Admin/server/routes/notices.routes.ts`. Those are now paths
> **inside that repository**, not inside this one. They have been left as written rather than
> rewritten, so the log still says what was true on the day.

---

## 3. Status at a glance

| Area | State |
|---|---|
| Database schema on Supabase | **Live and verified** — 19 tables, 14 enums, 35 FKs, 18 CHECKs, 14 triggers, 66 indexes, 4 migrations. **Phase 25's `20261018000000_avatar_preset` is written but NOT applied** — the API reads `users.avatarPreset` and will fail against the database until it is |
| Seed data (SRMUH + 4 departments + 8 Engineering branches) | **Live** |
| Row Level Security | **Enabled on all 19 tables, deny-by-default, no anon/authenticated grants** |
| Auth: email OTP signup/login | **Working end to end** — university domains only; the domain decides Student / Faculty |
| Registration (Welcome -> email -> code -> Student / Faculty form) | **Working** — verified by `smoke:features` and in the web build |
| Likes, upranks, ranked feed, feed filter | **Working** — persisted, race-safe, server-side filtering and ranking |
| Polls and MCQ quizzes | **Working** — one vote / one attempt enforced by the database; quiz answers never sent early |
| Faculty announcements + Activity notifications | **Working** — in-app and live over the socket; push notifications since phase 17 (device test pending) |
| Keyboard handling (all screens) | **Rewritten, type-checked, bundles — not yet tried on a physical device** (web has no software keyboard) |
| Auth: JWT access + refresh rotation | **Working, with reuse detection** |
| Auth: Google OAuth | **Built, disabled by feature flag** — needs client IDs |
| Feed CRUD + flat comments | **Working end to end** |
| Mobile app wired to the API | **Working on a real Android device** |
| People search (Home + Chat `+`) | **Working** — debounced, trigram-indexed, verified members only |
| Other users' profiles + Message action | **Working** |
| Message requests (send / accept / reject) | **Working**, duplicate-proof at the database level |
| 1-to-1 messaging | **Working**, persisted, realtime |
| Group chat (create / message / add / leave) | **Working**, persisted, realtime |
| Realtime (WebSocket on the API) | **Working** — verified in the web build and by the test suite |
| Profile setup (Student / Faculty) + Edit Profile | **Working** — verified in the web build and by the test suite |
| Faculty badge + blue avatar ring | **Working** on every identity surface, derived from `role` |
| Profile picture | **Optional since phase 25** — upload a photo, pick one of two built-in avatars, or keep your initials. Needs migration `20261018000000_avatar_preset` applied |
| Profile photos (Cloudinary) | **Built and tested against a local stand-in; switched OFF** until real Cloudinary credentials are supplied |
| Mock data in the mobile app | **Fully removed** (the last piece, `SAMPLE_CHATS`, removed 22 Sep) |
| Backend automated smoke suites | **170/170** (`npm run smoke:features`) + **37/37** (`npm run smoke`) + **102/102** (`npm run smoke:chat`) + **75/75** (`npm run smoke:profile`, uploads off; 50/50 with uploads on) |
| Implementation report | **Not written yet** — see Next steps |
| Working.pdf | **Updated 19 Oct 2026** - Addendum A (p.35) covers phases 16b-18, Addendum B (p.42) phases 18c-18e, **Addendum C (p.49) phases 18f-30** |
| UI redesign (phase 12, branch `ui-redesign`) | **Built; type-checked, Android bundle builds, signed-in screens checked in the web build (light + dark). Not yet run on a device - the branch adds native modules and needs `expo prebuild` + a rebuild first** |
| Dark mode | **Built (phase 12)** - follows the system setting; every colour comes from `theme/tokens.ts` |
| Admin (phase 13) | **Built** - one hardcoded admin (`Backend/src/config/admin.ts`), golden identity, removes any post as a "Deleted by Admin" tombstone. API verified (`smoke:admin-chat` 21/21); the admin path itself not yet exercised by signing in as the admin |
| Delete chat (phase 13) | **Built** - for everyone: direct chat by either member, group by its owner. API verified (`smoke:admin-chat`) |
| Home split UniLife / UniLearn + new post types (phase 11) | **Built; API verified by `smoke:sections` 112/112 and `smoke:features` 170/170; UI type-checked and bundled but not yet seen on web or a device** |
| `npm run smoke` after phase 11 | **34/37 - comment step fails while the Supabase session pooler is saturated; regression not yet ruled out** (phase 11, "Blocked / open issue"). **37/37 on 6 Oct (phase 16)** |
| Connections (phase 16) | **Built** - request / accept / reject (72 h cooldown) / cancel / remove, capped counts, mutuals, feed badge, Connections filter, pinned new posts. `smoke:connections` 153/153; checked in the web build; not on a device |
| Post expiry (phase 16) | **Built** - meetups (30 min after start), polls / quizzes (author-chosen close + 1 h), full teams (1 h, cancelled when a member leaves); sweeper in the API process. Verified by `smoke:connections`; **production needs the migration deployed** |
| Profile changes (phase 16) | **Built** - graduation year dropped, date of birth required for students (existing ones prompted), bio |
| Legal documents + consent (phase 17) | **Built** - 4 documents from `content/legal/` (placeholders unfilled - see `LEGAL_AUDIT.md`), sign-in checkbox, consent gate, `user_consents`. Verified by `smoke:privacy` and in the web build |
| Account deletion requests (phase 17) | **Built** - in-app flow + admin API (`/admin/deletion-requests`). Erasure itself is **manual** (no hard delete by design). `smoke:privacy` 67/67 |
| Push notifications (phase 17) | **Built, not yet on a device** - needs a rebuild + FCM / APNs credentials in EAS. Server side verified against a push stand-in. `pushLimiter` split into `pushTokenLimiter` (20/hr) + `preferencesLimiter` (30/hr) to fix 429 on `/push-tokens` (phase 18c). |
| Minimum age (phase 17) | **18** (was 15), client + server; decision to confirm |
| UniLearn library (phases 28-30) | **Built; seen on an Android emulator through phase 29** - Notes and PYQ shelves over two Mongo sources (the read-only Exclutch archive and members' own uploads), semester / department / course filters, upload to Google Drive. Phase 30 added the document sheet: details, 1-5 star ratings (`library_ratings` in Postgres), Download and Share. `smoke:library-rating` 14/14; **the sheet and a real shared link not yet seen on a device** |
| Shared document links (phase 30) | **Built, not yet exercised end to end** - `<PUBLIC_BASE_URL>/l/<source>/<id>` opens the document's sheet in the app. Needs `PUBLIC_BASE_URL` set on Railway; `ANDROID_CERT_FINGERPRINTS` + `IOS_APP_ID` additionally make the link skip the browser. Unset, Share falls back to a `uniconnect://` link |
| Society page (phases 24, 26) | **Built, not seen on screen** - `/club/[id]`, modelled on the profile screen, reached from a search result row or the directory card; served from admin content already in memory, with an honest "no longer listed" for an id the dashboard has removed. Since phase 26 it also carries the society's upcoming events, when and where it meets, and a contact. Web bundle emits the route |
| Clubs in Home search (phase 23) | **Built and tested, not seen on screen** - Home's bar now matches clubs as well as people, ranked name-first and capped at 3, from admin content already in memory. `clubSearch.test.ts` 17/17; verified against the live `Theia` club; web bundle builds (3,656 modules) |
| Notices (phase 22) | **Built and tested, not seen in a feed** - pinned above banners, undismissable, text and/or image, per-notice UniLife / UniLearn choice. New `admin_notices` table, `/public/notices/active`, a Notices page in the dashboard. `notices.test.ts` 10/10; admin smoke covers the CRUD end to end |
| Scheduled push notifications (phase 22) | **Built and tested, never fired** - durable rows plus a once-a-minute worker claiming them `FOR UPDATE SKIP LOCKED`; audience resolved at send time; a row more than 2 h late fails rather than arriving at 3am. `scheduler.test.ts` 9/9; smoke covers create / cancel / delete. **No scheduled push has actually been delivered yet** |
| Single university (phase 22) | **Done** - every college picker and filter removed from the dashboard (announcements, clubs, notifications audience, users, moderation). `university_id` columns and the queries reading them stay, so existing rows keep working; the read-only Campus page is unchanged |
| Admin banners & promotions placement (phase 21) | **Built, tested, not seen in a feed** - banners pinned first with a per-device dismiss "x"; promotions interleaved between posts by priority every 5 posts (gap shrinks on a short feed). `feedRows.test.ts` 12/12, `npm test` 22/22; admin content confirmed loading in the app's own browser context |
| iOS push (phase 20) | **Config complete, never built or run.** Transport is Expo -> APNs (**no Firebase on iOS**, no `GoogleService-Info.plist`). `UIBackgroundModes: remote-notification` and `aps-environment` (per build profile, via `app.config.js`) verified by `expo config --type introspect`. Foreground banners already handled by `setNotificationHandler` - **no Notifee**. **`ios/` has never been generated** (`expo prebuild -p ios` refuses to run on Windows); needs an Apple Developer account, an EAS iOS build and a physical iPhone |
| Notifications for everything (phase 18) | **Built** - every interaction on your posts, teams, meetups and chats notifies (Activity + push, 1 master toggle). `smoke:privacy` 95/95; push on a device still pending |
| Admin-managed content (phase 19) | **Built, not live for anyone** - banners, promotions, admin announcements and clubs from `UniConnect_Admin/`, with the dashboard deciding whether each appears, where, and in what order. App tests 10/10; web bundle builds; the dashboard -> endpoint path verified end to end. **Still not seen in a real signed-in feed**, and no *built* app can reach the admin server until it is hosted and one build ships with `EXPO_PUBLIC_ADMIN_URL`. In development that variable is now set explicitly (phase 21) rather than inferred |
| Progressive Web App (PWA, phase 33) | **Built and verified** — installable standalone PWA on desktop and mobile browsers via Expo Router static web export with Metro; custom `app/+html.tsx` document template injecting PWA meta, theme color `#AD0020`, apple touch icons, and service-worker registration; `public/manifest.json` with 192×192 and 512×512 standard & maskable icons generated from `UniConnectIcon.png`; production-ready `public/sw.js` with versioned cache (`uniconnect-pwa-v1`), network-first navigation with `/offline.html` fallback, and strict bypass for API/auth endpoints; clean `vercel.json` deployment rules. Native Android/iOS builds and configs 100% untouched. Export succeeds (39 static routes), preview verified on HTTP 200, 78/78 tests pass |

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

Phases 1-7 happened on 21 September 2026; phase 8 on 22 September; phase 9 on 23 September;
phase 10 on 24 September 2026; phase 11 on 29 September 2026.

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

### Phase 8 — Chat, message requests, groups, people search, realtime (22 September 2026)

Starting point: the Chats tab (`app/(tabs)/chats.tsx`, then untracked) rendered a hardcoded
`SAMPLE_CHATS` array (six invented conversations, a fake "Channels" filter, fake online dots and
read ticks, and a banner promising a WebSocket backend "soon"). No user search, no way to view
another user's profile, and no chat tables existed. The working tree also held uncommitted UI
work from before this session (side drawer, settings/about screens, reworked bottom nav bar,
removal of the Explore tab); that work was left untouched.

**Design decisions**

| Question | Decision | Why |
|---|---|---|
| Realtime transport | WebSocket on the Express server (`ws` package) | Users are not Supabase Auth users; Supabase Realtime would need a second auth system. See section 1 |
| Schema shape | One `conversations` table for direct and group chats, plus `conversation_members`, `messages`, `message_requests` | Conversation-centric, no per-type tables |
| Direct-chat uniqueness | `conversations.directKey` UNIQUE = the two user ids sorted and joined with `:` | The database makes a second direct chat for a pair impossible, including under races |
| Request uniqueness | `message_requests.pairKey` UNIQUE, one row per unordered pair; a rejected row is reused | Duplicate pending requests impossible in either direction; Prisma-expressible (no partial indexes) |
| Who can message | Verified members (`VERIFIED_STUDENT`/`VERIFIED_FACULTY`) only, both ends | Consistent with posting rules |
| After a rejection | The sender may ask the same person again after 7 days; the person who declined may reach out any time | Stops reject-and-resend spam without a block list |
| Group size | 3-50 members (creator + at least 2) | "Multiple members"; bounded fan-out |
| Group admin | Owner can add members; anyone can leave; ownership passes to the longest-standing member; an emptied group is deleted | Minimal - no admin UI existed to extend |
| Report on message requests | **Not built, by explicit user instruction** | Accept / Reject only |
| Unread state | `conversation_members.lastReadAt`; unread = others' messages newer than it | No per-message receipts table needed |

**Database** — migration `20260922000000_chat` (generated with `prisma migrate diff`, applied
with `node scripts/apply-sql.cjs ... --whole` as one transaction, recorded with `db:record`,
drift re-checked afterwards: empty diff):

- 3 enums: `ConversationType` (`DIRECT`/`GROUP`), `ConversationRole` (`OWNER`/`MEMBER`),
  `MessageRequestStatus` (`PENDING`/`ACCEPTED`/`REJECTED`).
- 4 tables: `conversations`, `conversation_members`, `messages`, `message_requests` (details in
  `Backend/DATABASE.md`).
- `pg_trgm` extension (in the `extensions` schema) + GIN trigram index on `users.fullName`.
- 5 CHECK constraints: conversation shape, message length/non-blank, request not-to-self,
  canonical pair key, request message length.
- 3 triggers: sender-must-be-member on `messages`; only-the-two-named-users on direct-chat
  membership; `lastActivityAt` bump on message insert.
- RLS enabled **and forced** on all four tables, zero policies, all grants revoked from
  `anon`/`authenticated`. `prisma/rls.sql` updated to include them. The chat tables are not in
  the `supabase_realtime` publication.

**Backend** — new files:

- `src/services/chat.service.ts` — inbox (keyset on `lastActivityAt`), conversation detail,
  message history (keyset), send, mark read, create group, add members, leave. Membership is
  checked on every call; non-members get **404**, never 403.
- `src/services/messageRequest.service.ts` — create (resolves to `request_sent` /
  `request_pending` / `incoming_request` / `conversation_exists`; retries on unique-violation
  races), list, accept (one transaction with a conditional PENDING->ACCEPTED claim; the request
  message becomes the conversation's first message with its original timestamp), reject.
- `src/services/user.service.ts` — people search (name first via the trigram index, then
  department/university; LIKE wildcards stripped) and profile + relationship.
- `src/realtime/hub.ts` (userId -> sockets registry, `publish`) and `src/realtime/server.ts`
  (WebSocket server on `/api/v1/realtime`; first-frame token auth; close 4001 at token expiry;
  30 s heartbeat reaps dead sockets; Origin checked against `CORS_ORIGINS` for browsers).
- `src/routes/chat.routes.ts` (`/users`, `/conversations`, `/message-requests`),
  `src/schemas/chat.schema.ts` (UUIDs lower-cased so pair keys are canonical).
- `scripts/chat-smoke-test.ts` (`npm run smoke:chat`).

Modified: `schema.prisma`, `serializers.ts` (user card/profile, participant, message,
conversation summary/detail, request — emails never included), `rateLimit.ts` (per-user
`messageLimiter` 60/min, `messageRequestLimiter` 30/h, `searchLimiter` 90/min),
`routes/index.ts`, `index.ts` (attach/close realtime), `clean-test-data.cjs` (also removes
orphaned conversations), `package.json` (`ws`, `@types/ws`, `smoke:chat`), README, DATABASE.md.

**Mobile** — new files:

- `lib/realtime.ts` — the single app-wide socket: backoff reconnect, 4001 -> token refresh via
  the API client's single-flight refresh (loop-guarded), generation counter so a fast
  background/foreground cannot open two sockets, 25 s keepalive.
- `context/RealtimeContext.tsx` — starts the socket when signed in + foregrounded, stops it on
  background/sign-out, folds events into the React Query cache in one place, refetches chat
  queries after any reconnect. Screens never subscribe to the socket.
- `lib/chatCache.ts` — `upsertMessage` (id-deduped) and the **outbox**: unsent/failed messages
  kept outside the query cache so a background refetch cannot drop them.
- `hooks/useChat.ts` (conversations, messages, send with optimistic outbox + retry, mark read,
  groups, requests) and `hooks/useUsers.ts` (debounced 300 ms abortable search, profile). Chat
  queries poll only while the socket is down.
- Components: `UserResultRow.tsx`, `UserSearchResults.tsx` (shared by Home, Chat `+`, group picker).
- Screens: `app/chat/[id].tsx`, `app/user/[id].tsx`, `app/search-users.tsx`,
  `app/create-group.tsx` (also "add people" mode), `app/group-info/[id].tsx`,
  `app/message-requests.tsx`.

Modified: `app/(tabs)/chats.tsx` (rewritten on the backend, same styling; filters now All /
Direct / Groups / Unread), `app/(tabs)/index.tsx` (people search bar; results replace the feed
while a query is active), `app/_layout.tsx` (routes + `RealtimeProvider`),
`app/(tabs)/notifications.tsx` (notice no longer claims DMs do not exist), `lib/api.ts`
(chat/people endpoints, exported `getAccessToken`), `lib/queryClient.ts` (keys),
`lib/config.ts` (`REALTIME_URL`), `lib/format.ts` (chat time helpers), `types/index.ts`.

**Verification actually performed**

- `npm run smoke:chat`: **102/102** against the running server and live database — search,
  profiles, request send/duplicate/reverse/accept/reject/cooldown, 1-to-1 and group messaging,
  realtime delivery to the right sockets (and not to outsiders), forged `senderId` ignored,
  non-members get 404 on every conversation route, 5 concurrent requests -> exactly 1 created,
  3 concurrent accepts -> exactly 1 succeeds and 1 conversation exists, group add/leave/owner
  handover, full history readable from a brand-new session. Plus raw-SQL attacks as the
  privileged role, all rejected by the database: non-member message insert, third member in a
  direct chat, duplicate direct chat, duplicate request row, self-request.
- `npm run smoke`: **37/37** (no regressions).
- `npx tsc --noEmit`: clean in both projects. `npx expo export --platform android`: bundles.
- Manual UI pass in the **Expo web** build (375x812) against the live API with throwaway
  accounts: Home search (6 keystrokes -> 1 request), profile -> Message -> request -> "Request
  sent"; the other user accepting from another client flipped the open profile to "Message"
  **live**; the opening message appears as the conversation's first message; an optimistic send
  confirmed without duplicating; a reply from another client appeared **live**; inbox with last
  message and requests badge; reject empties the requests list; Chat `+` on an existing contact
  opens the existing chat; group creation (Create disabled until 2 picked) -> group chat; a group
  message from another client appeared live with sender name; group info; everything persisted
  across a full reload. All test accounts were removed afterwards with `npm run db:clean-test`.
- **Not verified on a physical Android/iOS device in this session.** The native build bundles,
  but socket behaviour on a real phone (backgrounding, network changes) was only reasoned about.

### Phase 9 — Profile setup, editing, Faculty identity, profile photos (23 September 2026)

**What existed before.** There is no separate profile table: profile data already lived on
`users` (`fullName`, `avatarUrl`, `bio`, `departmentId`, `graduationYear`). A Student/Faculty
role **already existed** (`UserRole` enum) and so did **faculty verification**: `resolveVerification()`
makes an account `FACULTY` + `VERIFIED_FACULTY` only when its email domain is in the university's
`facultyEmailDomains`. Role was already serialized on every identity surface (post/comment
authors, chat participants, request senders, search cards). There was no image picker, no date
picker, no branch data anywhere, and no photo upload of any kind. `app/settings.tsx` and
`components/SideDrawer.tsx` drew their own initials circles, and settings printed "Verified"
for every account regardless of status.

**Design decisions**

| Question | Decision | Why |
|---|---|---|
| Where profile data lives | Extend `users`; no new table | Brief: no duplicate profile tables. `avatarUrl` is the existing `profile_photo_url` |
| Role representation | Existing `UserRole` enum (`STUDENT` / `FACULTY`; `ALUMNI` not offered) | Reuse the existing enum and its uppercase convention rather than add `student`/`faculty` strings |
| Can a user pick Faculty? | **Only if email verification says faculty.** The setup screen shows both cards; the card that does not match verification is locked with an explanation; the API returns 403 for a mismatch; a DB CHECK makes `role = FACULTY` impossible without `VERIFIED_FACULTY` | The brief asked to integrate with the existing faculty verification, not bypass it. Otherwise anyone could give themselves the blue badge |
| Role changes after setup | Rejected by the API (403); Edit Profile shows the role read-only | Brief: no unrestricted role switch |
| Badge / ring state | Nothing stored. `isFaculty(role)` in `lib/format.ts` is the single rule; `Avatar` takes `role`, `FacultyBadge` takes `role` | Brief: no `has_blue_ring` / `show_faculty_badge` flags |
| Branch | Free-text (2-80 chars) | **No branch data exists anywhere** in the project or database, and inventing SRMUH's branch list would be fabricated data. See "waiting on the user" below |
| Department | Chips from `GET /universities/:id/departments` (the seeded table); required only when the user's university has departments | Unverified accounts sit at the placeholder university, which has none |
| Gender | Enum of 4: `MALE`, `FEMALE`, `NON_BINARY`, `PREFER_NOT_TO_SAY` | Brief: store nothing unnecessary |
| Date of birth | `DATE` column; custom day/month/year picker (`components/DateField.tsx`); 1900 to 15 years ago | No typing of dates; no new native dependency; no timezone drift (verified: `2004-05-01` in -> `2004-05-01` stored) |
| Privacy | Date of birth and gender are returned **only** to the account itself (`/auth/me`), never in search, public profiles, posts, comments or chat | They are personal data other members have no need for |
| Photo storage | Cloudinary, signed direct upload. Postgres stores only `avatarUrl` + `avatarPublicId` | Brief |
| Photo required? | Required at setup **whenever uploads are available**. While Cloudinary is unconfigured, setup completes without a photo; once it is configured, anyone without a photo is sent back to add one | Otherwise every account - including the 4 real ones - would be locked out of the app until credentials arrive |
| Existing accounts | New columns nullable; `profileCompletedAt` NULL -> sent to setup on next launch, with name/department prefilled | Brief: do not destroy existing data |
| Profile save rate limit | New per-user `profileWriteLimiter` (30/min), not the shared per-IP `writeLimiter` | The test suite hit the per-IP limit - the same thing would happen to students behind one campus NAT |

**Database** — migration `20260923000000_profile` (diffed from the live DB, applied with
`--whole` as one transaction, recorded, drift re-checked: empty diff). Additive only; all 4
existing users were checked against every new constraint before applying.

- Enum `Gender`.
- `users` columns: `dateOfBirth DATE`, `gender`, `branch`, `avatarPublicId`, `profileCompletedAt`.
- CHECKs: `users_faculty_role_verified_check` (FACULTY requires VERIFIED_FACULTY or PENDING_OTP),
  `users_date_of_birth_check` (>= 1900-01-01), `users_branch_check` (2-80),
  `users_full_name_check` (2-120), `users_avatar_public_id_check` (public_id only with a URL).
- RLS: unchanged and still correct - the migration adds columns to `users`, which already has
  deny-by-default RLS and no `anon`/`authenticated` grants. The authorization rule "a user can
  only write their own profile" is structural: every profile route is `/users/me/...` and takes
  the user from the token; there is no parameter that names a user.

**Backend** — new: `src/lib/cloudinary.ts` (signing, upload tickets, Admin-API confirmation,
destroy), `src/services/profile.service.ts` (role rule, department rule, photo ordering),
`src/schemas/profile.schema.ts`, `src/routes/profile.routes.ts` (`POST /users/me/photo-upload`,
`PUT /users/me/profile`), `scripts/profile-smoke-test.ts` (`npm run smoke:profile`).
Modified: `schema.prisma`, `config/env.ts` (Cloudinary vars; refuses to boot if only some are
set), `.env.example`, `lib/serializers.ts` (`serializeUser` gains `dateOfBirth`, `gender`,
`branch`, `profileCompletedAt`, `profileComplete`; user cards gain `branch`),
`routes/auth.routes.ts` (`/auth/config` gains `photoUploadsEnabled`, `photoMaxBytes`),
`routes/index.ts` (`/users/me` mounted before `/users/:id`), `middleware/rateLimit.ts`,
`package.json`, README, DATABASE.md.

**Mobile** — new: `components/FacultyBadge.tsx`, `components/DateField.tsx`,
`components/ProfileForm.tsx` (one form for Student setup, Faculty setup and Edit Profile),
`lib/profileValidation.ts` (shared rules mirroring the server's zod schema),
`lib/photoUpload.ts` (pick -> square crop -> JPEG quality 0.7 -> type/size checks -> ticket ->
upload), `app/profile-setup.tsx`, `app/edit-profile.tsx`. Dependency added:
`expo-image-picker` (via `expo install`; plugin registered in `app.json` with photo-library
access only - camera and microphone permissions disabled).
Modified: `components/Avatar.tsx` (`role` prop -> blue ring), `app/_layout.tsx` (routing gate:
signed-in + incomplete profile -> `/profile-setup`; new routes), `context/AuthContext.tsx`
(`applyUser`), `lib/api.ts` (`saveProfile`, `createPhotoUploadTicket`, `listDepartments`, PUT),
`hooks/useMeta.ts` (`useDepartments`), `lib/queryClient.ts`, `lib/format.ts` (`isFaculty`,
gender labels, date formatting), `constants/theme.ts` (`facultyBlue` #2563EB and two tints),
`types/index.ts`.

**Faculty identity is applied everywhere identity is drawn** (badge next to the name + ring on
the avatar): post author header (feed and post detail), comment rows, comment composer avatar,
chat list, conversation header, group message sender avatar + name, message requests (received
and sent), group member list, people search results (Home + Chat `+` + group picker), other
users' profiles, own Profile tab, Edit Profile, side drawer, settings. Every `<Avatar>` in the
app now passes `role`. Settings' hard-coded "Verified" now shows the real verification status.

**Cloudinary architecture**

```
Image picker (library only, 1:1 crop, JPEG q0.7)
   -> client checks: JPG / PNG / WebP / HEIC, <= PROFILE_PHOTO_MAX_BYTES
   -> POST /users/me/photo-upload       server signs {public_id=<folder>/<userId>/<random>,
                                          timestamp, allowed_formats, overwrite=false}
   -> POST https://api.cloudinary.com/v1_1/<cloud>/image/upload   (file straight to Cloudinary)
   -> PUT /users/me/profile {photoPublicId}
        server: public_id must be under this user's prefix
                -> Cloudinary Admin API GET resources/image/upload/<id> (Basic auth, server-side)
                -> must exist, be an image, allowed format, within size
                -> store its secure_url + public_id
                -> only then destroy the previous photo
```

The signing algorithm was checked against the worked example in Cloudinary's documentation
(`bfd09f95f331f558cbd1320e67aa8d488770583e`). Cloudinary does not document how to verify the
signature on an upload *response*, so instead of relying on that, the server asks the Admin API
whether the asset exists. The app contains no Cloudinary credential: cloud name, API key and
signature arrive inside each short-lived ticket; the API secret never leaves the server.

Failure handling: a rejected or failed upload leaves the existing photo untouched and nothing is
saved (the app says why); if the database write fails after a successful upload, the new asset
is deleted; an over-size upload is rejected and deleted; the old asset is deleted only after the
new URL is committed. Deletes are best effort (logged), so a failure can orphan an asset but
never break a profile.

**Waiting on the user — Cloudinary configuration.** Set these in `Backend/.env` (never in the app):

| Variable | Required | What it is |
|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | yes | Cloudinary dashboard -> Settings -> API Keys |
| `CLOUDINARY_API_KEY` | yes | same page |
| `CLOUDINARY_API_SECRET` | yes | same page - server only |
| `CLOUDINARY_AVATAR_FOLDER` | optional | e.g. `uniconnect/avatars`; empty = no folder |
| `PROFILE_PHOTO_MAX_BYTES` | optional | default 5 MB |

Setting all three required values switches photo upload on (restart the API); no code change.
Until then: `POST /users/me/photo-upload` returns 503, the app shows "Photo upload is not
available yet", and setup completes without a photo. **Nothing about the real Cloudinary account
has been tested** - no transformations, eager derivatives, upload presets or moderation are
configured, because none were provided.

**Verification actually performed**

- `npm run smoke:profile`: **74/74**. Part A against the dev server (uploads off): setup
  requires a role; student cannot pick Faculty and faculty cannot pick Student (403); 12
  invalid inputs rejected (empty name, 30 Feb, future date, under 15, pre-1900, bad format,
  unknown/missing gender, missing/1-char branch, missing/unknown department); student setup and
  every field persisted; every field edited and persisted; Edit Profile cannot switch role
  either way; faculty-domain account is FACULTY and its role reaches search, public profile,
  comment author, request sender, chat list and message sender; public views never expose date
  of birth, gender or email; unverified account cannot pick Faculty and can finish without a
  department but cannot claim another university's; no route writes another user's profile; an
  id smuggled in the body changes only the caller; the database refuses FACULTY on a
  student-verified account. Part B against a second API instance and a local Cloudinary
  stand-in that verifies signatures: photo required when uploads are on; ticket has no secret,
  a user-bound public_id and a correct signature; a tampered signed field and a non-image
  format are rejected; another user cannot claim your upload; a never-uploaded id is rejected;
  upload -> setup stores Cloudinary's URL; a failed replacement keeps the old photo; a
  replacement deletes the old asset; an over-size upload is rejected and deleted.
- `npm run smoke` **37/37** and `npm run smoke:chat` **102/102** after the change.
- `npx tsc --noEmit` clean in both projects; no unused locals in any new or changed file;
  `npx expo export --platform android` bundles.
- Manual pass in the Expo web build (375x812) against the live API: an incomplete account is
  routed to setup; the Faculty card is locked for a student with the explanation shown; an
  empty submit shows every field error and sends nothing; the date picker lists years only up to
  the 15-year limit; **a student profile was created through the form** and the gate moved on to
  Home; the edit screen pre-filled every value, showed the role read-only, and saved an edited
  name, department and branch (confirmed via the API). With a faculty account set up, the
  student's app showed exactly one blue badge and a blue ring (`rgb(37, 99, 235)`) on the faculty
  user - and none on students - in comments, chat list, conversation header, search results and
  the faculty profile; the faculty's own Profile tab and Edit Profile showed the badge, the ring
  and a read-only role. All test accounts were removed afterwards.
- **Test-environment limitation:** the browser pane was not painting (`requestAnimationFrame`
  never fired), so screenshots timed out and RN-web's slide-out modal animation could not
  finish. Checks were therefore made through the DOM (accessibility labels and computed border
  colours) rather than by eye, and two taps were issued as DOM clicks.
- **Not tested:** the photo picker and a real upload on a device or against real Cloudinary
  (no credentials); anything on a physical phone.

### Phase 10 — Onboarding by email domain, post types, reactions, announcements, keyboard (24 September 2026)

**Starting point.** Sign-up asked for a name on the email screen and let any domain in
(non-university addresses were parked in `PENDING_MANUAL_VERIFICATION`). Profile setup showed a
Student/Faculty picker, required a date of birth, and took Branch as free text. Departments were
CSE/ECE/IT/MECH. Posts had one shape; `likeCount` existed but nothing wrote it; there were no
upranks, polls, quizzes, announcements or notifications. Home had a row of category chips. The
shared `KeyboardAvoidingWrapper` used `behavior="padding"` on iOS and **nothing on Android**; with
edge-to-edge on (`android/gradle.properties: edgeToEdgeEnabled=true`, enforced from Android 15),
`adjustResize` no longer shrinks the window, so inputs stayed behind the keyboard on phones whose
OS does not resize - the reported "works on my phone, not on others".

#### Implemented

- **Keyboard avoiding across the app** - `KeyboardAvoidingWrapper` rewritten in place (same props,
  so every screen that used it is fixed at once) plus `KeyboardAwareScrollView` /
  `useRevealFocusedInput` for forms. See "Keyboard handling" below.
- **New OTP / domain-based onboarding** - Welcome -> Email -> Code -> Student or Faculty
  registration (chosen by the server from the email domain) -> Home.
- **Student registration** - Name, Department, Branch (dependent: only for a department that has
  branches; changing department clears it), Gender.
- **Faculty registration** - Name, Prefix (Mr/Ms/Dr/Prof), Department, Designation (Assistant
  Prof / Associate Prof / HOD / Dean), Gender. Faculty badge/ring unchanged; the prefix now shows
  with the name ("Dr. Meera Rao") and the designation replaces "FACULTY" under it.
- **Post likes** - persisted, idempotent, race-safe, state in every feed response.
- **Post upranking** - persisted; lifts a post in a ranked home feed (log-scale, see DATABASE.md);
  not allowed on your own post.
- **Home filter** - chips removed; a Filter button in the search bar opens a bottom sheet with
  Show (All / Posts / Polls / MCQ Quizzes / Announcements - from `GET /meta/post-types`) and Topic
  (the 13 categories). Applied server-side, so it pages correctly.
- **Poll posts** - 2-10 distinct options, one vote per user, results (counts + %) after voting.
- **MCQ quiz posts** - 2-10 options, one correct, one attempt per user, verdict + correct option +
  distribution after answering. The answer never reaches a client before its attempt.
- **Profile from comments** - a comment's avatar and name both open the commenter's profile (your
  own opens the Profile tab); post author headers do the same in the feed and post detail.
- **Faculty announcement posts** - faculty only; audience All or Department Students.
- **Activity notifications** - announcements notify their audience (written server-side in the same
  transaction as the post), listed in Activity with unread highlighting and an unread dot on the
  Activity tab; tapping opens the announcement. Delivered live over the existing WebSocket.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Where the role comes from | The email domain, server-side (`requireSupportedDomain()` -> `resolveVerification()`), as before - the registration screen no longer offers a choice at all | The brief: do not trust the client. The picker was a confirmation of the same fact |
| Non-university domains | **Rejected** at `/otp/request` (and `/google`) with a message listing the accepted domains, read from `universities` | Brief. The manual-verification parking lot can no longer be entered; existing legacy accounts in it still cannot post |
| Name at sign-up | Not asked. A new account is created as "New member" until registration; search excludes unregistered accounts | The name now lives in the registration form |
| Branch | `branches` table (FK to department) seeded like departments - the step Progress.md next-step #4 proposed. The app shows Branch only when the chosen department has branches, so the dependency is data, not an `if (Engineering)` | Brief: centralised, not hardcoded per screen |
| Branch integrity | Composite FK `users(branchId, departmentId) -> branches(id, departmentId)` + CHECK | A branch can never belong to another department, even via raw SQL |
| Date of birth | Optional; shown only in Edit Profile | Not in either registration form in the brief; existing values are kept |
| Profile photo | Kept exactly as before: required at registration **while photo upload is on** (it is now - Cloudinary is configured) | Existing product rule from phase 9; see Remaining issues |
| Existing accounts | Registration completeness now includes the role's required fields. The existing faculty account (no prefix/designation) will be sent back to registration once, prefilled | Same mechanism as the photo rule |
| Likes/upranks API | `PUT` to set, `DELETE` to clear - idempotent; counts kept by triggers | Repeats and retries cannot double count |
| Rapid taps (client) | One request in flight per post; when it returns and the last tap disagrees, one more is sent; the server's count is written back | Two in-flight requests could otherwise land out of order |
| Ranking | `rankedAt = createdAt + 12.5 h x log10(1 + upranks)`, stored and maintained by trigger; home feed `sort=ranked`, profiles `sort=latest` | Upranks lift without burying new posts; a stored key keeps keyset pagination stable (a score computed per request cannot page) |
| Post types | `posts.type` enum (`POST`/`POLL`/`QUIZ`/`ANNOUNCEMENT`), category kept for all | One table, one feed query; a new type is an enum value |
| Poll/quiz options | One `post_options` table; the quiz answer in a separate `quiz_keys` table | Nothing that reads options for the feed can leak the answer; the key is loaded only for quizzes the viewer wrote or answered |
| Quiz correctness | Computed by a trigger from `quiz_keys` | Cannot be supplied or spoofed by any client, even with direct DB access as the API role |
| Poll results before voting | Hidden (only the total is shown); the author sees results | Seeing the split first would nudge votes; the total is not misleading |
| Announcement visibility | ALL: everyone at the university. DEPARTMENT: members of that department and the author; 404 to others (feed, detail, comments, reactions) | Targeted content; 404 so its existence is not revealed |
| Announcement recipients | ALL: every verified, active member except the author. DEPARTMENT: verified students of the author's department | Brief. Faculty are not sent a "department students" notice |
| Department targeting | Always the author's own department from the database; any id in the body is ignored; a trigger enforces it | Brief: no unauthorized department targeting |
| Notifications | New `notifications` table, one set-based `INSERT ... SELECT ... ON CONFLICT DO NOTHING RETURNING` inside the post's transaction; realtime `notification.created` after commit | No separate system; no client-side generation; no duplicates (unique key) |
| Push notifications | Not built | No push infrastructure exists in the project (no expo-notifications, no tokens). Activity rows persist and arrive live while the app is open |
| Reaction rate limit | New per-user `reactionLimiter` (120/min) | The per-IP `writeLimiter` would throttle a whole campus NAT |

#### Database changes

Migration `20260924000000_post_types` (details and every constraint/trigger in `Backend/DATABASE.md`):

- Enums: `PostType`, `AnnouncementAudience`, `NamePrefix`, `FacultyDesignation`, `NotificationType`.
- Tables: `branches`, `post_likes`, `post_upranks`, `post_options`, `quiz_keys`, `poll_votes`,
  `quiz_attempts`, `notifications` (8 new; 19 in total).
- Columns: `users.branchId`, `users.namePrefix`, `users.designation`, `departments.sortOrder`,
  `posts.type`, `posts.audience`, `posts.audienceDepartmentId`, `posts.uprankCount`,
  `posts.rankedAt`. **Dropped:** `users.branch` (free text) after mapping its values.
- Keys/indexes: PKs `(postId, userId)` on likes, upranks, votes, attempts; UNIQUE
  `(recipientId, type, postId)` on notifications; composite FKs pinning branch -> own department
  and vote/attempt/key option -> same post; ranked feed indexes
  `(universityId, rankedAt DESC, id DESC)` and `(universityId, type, rankedAt DESC, id DESC)`.
- CHECKs: `users_student_role_verified_check`, `users_faculty_fields_check`, `users_branch_check`,
  `branches_name_check`, `posts_announcement_audience_check`, `posts_audience_department_check`,
  `post_options_position_check`, `post_options_text_check`, `notifications_not_self_check`.
- Function `post_rank_time()`; 11 triggers (`posts_before_write`, `post_likes_count`,
  `post_upranks_guard`, `post_upranks_count`, `poll_votes_rules`, `poll_votes_immutable`,
  `poll_votes_count`, `quiz_attempts_rules`, `quiz_attempts_immutable`, `quiz_attempts_count`,
  `quiz_keys_rules`).
- RLS enabled on all 8 new tables, forced on `quiz_keys`, `quiz_attempts`, `poll_votes`,
  `notifications`; grants revoked from `anon`/`authenticated`; `prisma/rls.sql` updated.
- Data: departments replaced by Engineering / Science and Humanities / Law / Management (+ 8
  Engineering branches); existing users remapped (see DATABASE.md); existing posts'
  `rankedAt` = `createdAt`. `prisma/seed.ts` now seeds the same (idempotent with the migration).
- Process: diffed from the live DB, dry-run in `BEGIN ... ROLLBACK`, applied with `--whole`,
  recorded, drift re-checked (empty diff).

#### Backend changes

- New: `src/services/notification.service.ts`, `src/routes/notification.routes.ts`
  (`GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/read`),
  `scripts/smoke-kit.ts` (legacy-outsider fixture + registration helper),
  `scripts/feature-smoke-test.ts` (`npm run smoke:features`).
- `services/verification.service.ts` - `requireSupportedDomain()` (reject + list accepted domains).
- `services/auth.service.ts` - domain check first; no name required; SIGNUP purpose until the first
  code is redeemed; `UNREGISTERED_NAME`; Google path uses the same domain rule.
- `services/profile.service.ts` + `schemas/profile.schema.ts` - role-specific registration fields,
  dependent branch validation, optional date of birth.
- `services/post.service.ts` (rewritten around the same patterns) - `visibleTo()` rule used by every
  read and write; `listFeed` with `type`, `sort` (ranked/latest) and batched viewer state (one query
  per relation per page + one for revealable quiz keys); typed `createPost` in one transaction with
  options / quiz key / notification fan-out; `setLike`, `setUprank`, `votePoll`, `answerQuiz`.
- `schemas/post.schema.ts` - discriminated create body (no `type` = `POST`, so old clients work),
  feed `type`/`sort`, `chooseOptionSchema`.
- `routes/post.routes.ts` - like/uprank (PUT/DELETE), vote, answer.
- `routes/university.routes.ts` - departments in form order with branches; `GET /meta/post-types`.
- `lib/serializers.ts` - branch object, prefix, designation; `serializePost(post, viewer)` with
  `viewer`, `poll`, `quiz`; `serializeNotification`; role-aware `isProfileComplete`.
- `services/user.service.ts` - search excludes unregistered accounts.
- `realtime/hub.ts` - `notification.created` event. `middleware/rateLimit.ts` - `reactionLimiter`.
- Suites updated for the domain rule: `smoke-test.ts`, `chat-smoke-test.ts` (members register;
  outsider is a legacy fixture), `profile-smoke-test.ts` (branch ids, faculty fields, optional DOB).

#### Frontend changes

- Keyboard: `components/KeyboardAvoidingWrapper.tsx` (rewritten), `components/KeyboardAwareScrollView.tsx` (new).
- Auth: `app/(auth)/welcome.tsx` (new), `app/(auth)/_layout.tsx`, `app/(auth)/sign-in.tsx` (no name
  field, format + domain check, accepted domains shown), `app/(auth)/verify.tsx`, `app/_layout.tsx`
  (signed-out -> Welcome), `app/profile-setup.tsx`.
- Registration: `components/ProfileForm.tsx` (Student / Faculty forms by role, dependent branch),
  `lib/profileValidation.ts`.
- Feed: `components/PostCard.tsx` (types, announcement banner, author link, `useOpenProfile`),
  `components/InteractionButtons.tsx` (Like, Up Rank), `components/PostChoices.tsx` (new - poll and
  quiz blocks), `components/FeedFilterSheet.tsx` (new), `components/AuthorHeader.tsx` (prefix,
  designation), `components/SearchBar.tsx` (filter button label), `app/(tabs)/index.tsx` (chips
  -> filter), `app/create-post.tsx` (type selector, poll/quiz options, faculty announcement
  audience), `app/comments.tsx` (full PostCard; avatar + name open profiles).
- Activity: `app/(tabs)/notifications.tsx` (announcements + replies), `hooks/useNotifications.ts`
  (new), `components/BottomNavBar.tsx` (unread dot), `context/RealtimeContext.tsx`.
- Profiles: `app/(tabs)/profile.tsx`, `app/user/[id].tsx`, `components/UserResultRow.tsx` (branch
  object, prefix, designation).
- Data layer: `hooks/useFeed.ts` (type/sort, dedupe, `patchPost`, `usePostReaction`, poll/quiz
  mutations), `hooks/useMeta.ts` (`usePostTypes`), `lib/api.ts`, `lib/queryClient.ts`,
  `lib/format.ts`, `types/index.ts`, `constants/theme.ts`.

#### Keyboard handling

`KeyboardAvoidingWrapper` measures its own bottom edge (`measureInWindow`) against the keyboard's
top edge (`endCoordinates.screenY` - window coordinates on both platforms; on Android RN derives it
from the visible display frame) and pads by exactly the overlap:

- OS already resized the window (older Android without edge-to-edge) -> overlap 0, nothing added.
- Edge-to-edge Android / iOS -> overlap = the keyboard over the content (above the nav bar / safe area).
- Keyboard height changes (suggestion bar, emoji panel) -> Android re-emits `keyboardDidShow`, iOS
  `keyboardWillChangeFrame`; it re-measures. Layout changes while open re-measure too.
- Hidden -> 0, so no blank space is left behind. iOS follows the keyboard's own animation.
- Opening a screen while the keyboard is already up is handled (`Keyboard.metrics()`).

`KeyboardAwareScrollView` / `useRevealFocusedInput` keeps the focused input in the (shrunken)
viewport - after the keyboard opens, after the viewport changes, and while a multiline input grows.
iOS: drag-to-dismiss (`interactive`); Android: no dismiss-on-drag (scrolling to the next field
must not close the keyboard; Back or the keyboard's key does). Used by sign-in, verify,
registration/Edit Profile, the composer and the message-request composer on profiles; list screens
with a bottom composer (comments, chat) get it from the wrapper. The two bottom sheets (date
picker, feed filter) contain no text inputs.

#### Testing

Actually run:

- `npm run smoke:features`: **170/170** (own API instance, photo upload off). Covers: unsupported,
  look-alike-subdomain and suffix domains rejected; upper case + spaces normalised; wrong code,
  cooldown, expired code, new code; SIGNUP vs LOGIN for half-finished sign-ups; unregistered users
  routed to registration, registered users not; role from domain; departments/branches in order;
  8 invalid student and 7 invalid faculty registrations rejected; department change clears branch;
  likes (idempotent, 6 concurrent -> 1, rapid like/unlike race -> count equals rows); upranks
  (idempotent, concurrent, self-uprank refused, ranking lifts an older post above a newer one and
  falls back after removal, `sort=latest` unaffected, ranked paging 2-at-a-time equals one page with
  no duplicates); polls (invalid shapes, results hidden before voting, 3 concurrent votes -> 1,
  foreign option refused); quizzes (answer absent from detail, feed and raw JSON before an attempt,
  verdict + reveal after, second attempt 409, author cannot answer, forged `isCorrect` overwritten,
  key immutable); filters (each type, type+category, filtered paging); announcements (student 403,
  department target forced to own, notified = exactly that department's students, others 404 on the
  post and its comments, ALL notifies everyone but the author and legacy accounts, no duplicates,
  realtime event only to recipients, notification shape, unread count, mark read is per user,
  deleted post leaves Activity); comment author id opens that user's profile; public profiles hide
  email/gender/DOB. Every database rule is also attacked with raw SQL, each with a positive control.
- `npm run smoke` **37/37**; `npm run smoke:chat` **102/102**; `npm run smoke:profile` **75/75**
  (uploads off) and **50/50** against the main server (uploads on). All test data removed
  afterwards; real data verified unchanged (6 users, 6 posts, counts back to 0, `rankedAt` = `createdAt`).
- `npx tsc --noEmit` clean in both projects; `npx expo export --platform android` bundles (6.3 MB).
- Manual pass in the **Expo web build (390x844)** against an uploads-off API with throwaway
  accounts: Welcome -> email (gmail rejected client-side with the domain list; upper-case address
  normalised) -> wrong code message -> code -> **Student registration** (empty submit shows every
  error; Branch hidden until a department; Engineering shows exactly the 8 branches; Law hides and
  clears the branch; back to Engineering it is unselected) -> Home. Rapid like/unlike/like on a
  post persisted as exactly one like; uprank moved a post up one place; composer: student sees no
  Announcement type, duplicate poll options caught, poll created; Filter -> Polls showed only the
  2 polls with "Clear filter"; voted -> results; answered a quiz wrongly -> "Not quite", correct
  option green, mine red; Activity tab showed 2 unread, both announcements with faculty name,
  audience, title and time, and cleared the badge; tapping one opened the announcement; a comment's
  avatar and a comment's name each opened that commenter's profile and Back returned. **Faculty
  registration** (empty submit errors for prefix/designation; Prof/Law/Dean saved) -> the Engineering
  announcement is not in a Law faculty member's feed; composer offers Announcement with "Only Law
  students are notified"; department announcement posted with 0 recipients (no Law students exist);
  database recipient checks matched exactly.
- Bugs found and fixed during that pass: `TextInput.State` is missing on react-native-web (the
  reveal hook threw there); `dismissOnTouchOutside` blurred inputs on web; the composer stranded
  users when opened without history; the registration avatar showed "NM" from the placeholder name;
  Activity marked rows read before they were shown; radio controls lacked `checked` state.

Not tested (be explicit):

- **Keyboard behaviour on any physical device or simulator.** Web has no software keyboard, so the
  new wrapper was verified only by reading RN 0.86's keyboard event source and by type-checking. It
  needs a pass on an edge-to-edge Android phone (Android 15+), an older Android phone, and an iPhone:
  sign-in, verify, registration, composer (poll/quiz options near the bottom), comments, chat,
  message-request composer.
- Nothing was run on iOS at all, and nothing on a physical Android device in this session.
- Screenshots in the browser pane were unreliable again (the pane stopped painting part-way), so the
  web checks were made through the DOM / accessibility tree; RN-web's modal slide never finished
  there, so the filter sheet's buttons were pressed as DOM clicks.

#### Remaining issues / TODOs

- **Photo at registration.** Cloudinary is now configured, so the existing rule "photo required at
  setup while uploads are on" makes the photo a required registration field in addition to the
  fields in the brief. Removing it is a one-line change in `isProfileComplete` + `saveProfile` if
  that is the intent - left as-is because it is existing, documented behaviour.
- **Push notifications** are not built (no infrastructure). Announcements reach Activity in-app
  (live while the app is open, on next load otherwise).
- The existing faculty account (Ritu Dagar) will be asked once for prefix and designation. The
  student with no department (Himanshu Shekhar) had not finished setup and still has not.
- Existing branch text `CSE` on the faculty account and any unmapped text were dropped (faculty have
  no branch now); student values `Core`/`CORE`/`CEDA` were mapped.
- Sign-out on the Profile tab uses `Alert.alert`, which does nothing on react-native-web
  (pre-existing; native is unaffected).
- The feed's ranked keyset can skip a post that is upranked while someone is mid-scroll (it moves
  above the cursor); pull-to-refresh shows it. Duplicates are de-duplicated client-side.
- Modals with text inputs: none exist. RN's Android `Modal` is a separate window that does not emit
  keyboard events to the wrapper - put inputs in screens, not modals, or revisit if one is added.

### Phase 11 — UniLife / UniLearn home split, new post types, skeletons (29 September 2026)

Branch `feature/unilife-unilearn` (cut from `chats-implementation` at `3f92875`, because `main`
is still the initial commit and lacks phases 8-10).

**Scope, as approved by the user** (they cut the original brief down to exactly this): split Home
into **UniLife** and **UniLearn**. UniLife - text posts (unchanged), **photo posts 1:1 / 4:5**, the
same Like / Uprank / Comment, **double tap to like** (text and photo posts), comment label
**"Comment"** on photo posts and **"Join Discussion"** on text posts, **"Anyone up for ...?" meetups**,
**anonymous confessions**, every post across the university. UniLearn - existing poll / text / quiz,
**no photos**, **teammate-requirement posts** ("I have these skills"), **hackathon team formation**,
and a **department filter** defaulting to the user's department. Plus **skeleton loading**, and
photos stored in the **existing Cloudinary account**.

Deliberately **not** built (were in the longer original brief, dropped by the user): lost & found,
events, ask-around, category chips, report / save, doubts with accepted answer, study groups,
resource links, tag search, mentor requests, horizontal swipe between sections, composer draft
persistence.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Existing posts | Backfill: POLL/QUIZ -> UniLearn (+ author's department); everything else UniLife (incl. announcements) | Brief's rule; announcements default to UniLife as nothing said otherwise |
| Old installed app builds | A feed request **without `section`** gets both halves but **only the 4 original types**; `/meta/post-types` without `?section` returns the original 4; a create body without `section` is UniLife | An old build would crash on a confession (`author: null`) or render unknown types |
| Profiles / Activity | New clients pass `section=ALL` (both halves, all types) | Keeps legacy default intact |
| Where a post's section comes from | The type decides; only POST (text) is chosen by the client | Server-side rule, backed by `posts_section_type_check` |
| UniLearn department | Always the author's department, set by a trigger at insert | Client can never target another department |
| Department filter | `department=mine|all|<uuid>`, UniLearn only, server-side, pages with the keyset; "mine" with no department = all + a prompt in the app | Brief |
| Photo pipeline | Same signed-upload + Admin-API-confirm flow as profile photos, folder `unilife/posts/<userId>/`. The signed ticket carries an **incoming transformation** `ar_<ratio>,c_fill,g_center/c_limit,w_1080`; the server then checks the stored width/height is 1:1 or 4:5 (±1%), format jpg/png/webp, <= 5 MB, and the public_id is under the user's prefix | Expo 57's picker crops to an aspect only on **Android**; iOS crops square only and web has no cropper. Cloudinary guarantees the shape everywhere; the server never trusts the client |
| New native dependencies | **None** (no gesture-handler, no image-manipulator) | A native rebuild of the dev client was not approved; picker `quality: 0.8` does the JPEG compression |
| Photo cleanup | Deleting a photo post destroys the asset (post rows stay soft-deleted); a failed post creation destroys the just-confirmed asset; a rejected upload (bad shape/format/size) is destroyed | No orphans except an upload whose post is never submitted (see TODOs) |
| Confession anonymity | `authorId` stays on the row (deletes, limits, DB-level moderation); `serializePost` returns `author: null` for everyone incl. the author (who gets `viewer.isAuthor`); lists by author exclude confessions; comments on a confession have `author: null` + a per-post alias (HMAC of post+user with the JWT secret) - the confession's author is "Author" | Never in any payload, not only hidden in UI. No admin role exists, so no admin endpoint was added |
| Confession abuse guard | 5 per author per rolling 24 h, counted from the DB (deleted ones count); guidelines notice in the composer; a confession can never be turned into a named post (trigger) | Survives restarts; delete-and-repost does not reset it |
| Meetups | "I'm in" = PUT/DELETE `/posts/:id/participation` (idempotent); optional time, place, spots; author closes; expired after `eventAt` (computed on read, no cron) | Same idiom as likes |
| Team / hackathon | **One** join-request system: ask (message + skills) -> author accepts/declines; accepted people become participants; the post closes itself when full (trigger, row lock => no overfill under races). Contact after acceptance goes through the existing profile -> message-request flow; no emails/phones are shown | Brief asked for one shared flow |
| Join notifications | New `JOIN_REQUEST` (to the author; one row per post, refreshed by each new applicant via `ON CONFLICT DO UPDATE`) and `JOIN_ACCEPTED` (to the applicant); live over the existing socket | Existing unique key `(recipient, type, post)` would otherwise drop a second applicant |
| Double tap | `DoubleTapLike` wraps only the post body (text / photo); two taps < 280 ms = like; calls the **same** `usePostReaction('like')` with a new "set" argument (`true`), so it can only like, repeats send nothing, rollback is the existing one. Single tap (open post) waits out the window. Screen readers get a "Like" accessibility action; reduce-motion shortens the heart | Brief: reuse the like code path, no unlike |
| Comment label | `constants/labels.ts`: UniLife IMAGE -> "Comment", other UniLife -> "Join Discussion", UniLearn unchanged (icon + count) | Wording only |
| Home routing | `/(tabs)?section=unilife|unilearn` via `router.setParams` (replace, not push); last tab remembered in SecureStore/localStorage (`preferenceStorage`); default UniLife | Deep links and reloads open the right half |
| Swipe between halves | **Not built** - tap only | Would need gesture-handler (native rebuild) and would fight the horizontal department / time chip rows |
| Dark mode | Not built; new tokens are light only | The app has no dark theme to extend |
| Skeletons | One `Skeleton` primitive (`Bone` + one pulsing `SkeletonBlock` per card, reduce-motion = still); feed per section (UniLife text/photo/text, UniLearn poll/team/text), photo placeholders at the stored aspect, comments, load-more, join-request screens. Shown on first load, on a department/filter change with no cache, never over cached data | Brief |

#### Database — migration `20260929000000_sections`

Full detail in `Backend/DATABASE.md` ("UniLife / UniLearn sections"). Summary: 4 enums + 7 enum
values; 13 `posts` columns; tables `post_participants`, `join_requests`; 8 CHECKs; triggers
`posts_section_rules`, `post_participants_rules`, `post_participants_immutable`,
`post_participants_count`, `join_requests_rules`; 3 indexes; RLS on both tables. Dry-run in
`BEGIN ... ROLLBACK`, applied `--whole`, recorded, drift empty. **Rollback:**
`node scripts/apply-sql.cjs prisma/migrations/20260929000000_sections/rollback.sql --whole`, delete
its `_prisma_migrations` row, revert `schema.prisma`, `npm run prisma:generate` (the rollback
deletes posts of the new types first; list their `imagePublicId`s before running it). The rollback
was dry-run too.

#### New / changed endpoints (all authenticated; writes need a verified account)

| Endpoint | Contract | Limiter |
|---|---|---|
| `GET /posts` | + `section=UNILIFE|UNILEARN|ALL` (absent = legacy), `department=mine|all|<uuid>` (UniLearn only) | global |
| `POST /posts` | + types IMAGE `{content?, image:{publicId, aspect:"1:1"|"4:5"}}`, MEETUP `{title, content?, meetupCategory, location?, eventAt?, spots?}`, CONFESSION `{content}`, TEAM `{title, content, skills[1-10], spots 1-20, eventAt?}`, HACKATHON `{title, content?, eventAt, mode, currentMembers, teamSizeCap, rolesNeeded[], skills[]}`; POST gains optional `section`. Any `image` on a non-IMAGE body is refused (400, "Photos are not allowed in UniLearn" on UniLearn types) | write (per IP) |
| Post JSON | + `section, anonymous, department, status, eventAt, expired, details, image{url,width,height,aspect}, participation{count,spotsTotal,spotsLeft,joined,open,preview[]}, joinRequests{mine, pendingCount (author only)}`; `author` is `null` on confessions | - |
| Comment JSON | + `anonymous{alias,isPostAuthor}` (confessions; `author: null`), `isMine` | - |
| `POST /posts/image-upload` `{aspect}` | signed Cloudinary ticket (503 while Cloudinary is off) | photoUpload (per user) |
| `PUT` / `DELETE /posts/:id/participation` | meetup "I'm in" / leave -> post | reaction |
| `POST /posts/:id/close` | author only -> post | write |
| `GET /posts/:id/join-requests` | author only (403 otherwise) | global |
| `POST /posts/:id/join-requests` `{message, skills[]}` | 201 -> post; 409 duplicate / closed | joinRequest (60/h/user, new) |
| `DELETE /posts/:id/join-requests/mine` | withdraw -> post | joinRequest |
| `POST /join-requests/:id/accept` / `decline` | author only (404 otherwise) -> `{requests, post}`; 409 if answered/full | joinRequest |
| `GET /meta/post-types?section=` | types of that half (none = original 4) | - |

New env var (optional, not a secret): `CLOUDINARY_POST_FOLDER` (default `unilife/posts`).

#### Files

- Backend new: `prisma/migrations/20260929000000_sections/{migration,rollback}.sql`,
  `scripts/section-smoke-test.ts` (`npm run smoke:sections`), generated `JoinRequest.ts`,
  `PostParticipant.ts`.
- Backend changed: `prisma/schema.prisma`, `prisma/rls.sql`, `src/config/env.ts`,
  `src/lib/cloudinary.ts` (shared Admin-API lookup; post-image ticket/confirm; avatar behaviour
  unchanged), `src/lib/serializers.ts`, `src/schemas/post.schema.ts`, `src/services/post.service.ts`,
  `src/routes/post.routes.ts`, `src/routes/university.routes.ts`, `src/routes/index.ts`,
  `src/middleware/rateLimit.ts`, `package.json`, `.env.example`, `DATABASE.md`, generated client.
- Mobile new: `components/SectionSwitcher.tsx`, `SectionFeed.tsx`, `DoubleTapLike.tsx`,
  `PostBlocks.tsx` (photo, anonymous header, meetup, team/hackathon), `Skeleton.tsx`,
  `PostSkeletons.tsx`; `app/join-request.tsx`, `app/join-requests/[postId].tsx`;
  `lib/homeSection.ts`; `constants/labels.ts`.
- Mobile changed: `app/(tabs)/index.tsx` (shell with two mounted panes), `app/create-post.tsx`
  (section-aware types + photo/meetup/confession/team/hackathon forms), `app/comments.tsx`
  (aliases, skeletons), `app/(tabs)/notifications.tsx` (join rows), `app/(tabs)/profile.tsx`,
  `app/user/[id].tsx`, `app/_layout.tsx`, `components/PostCard.tsx`, `InteractionButtons.tsx`
  (`commentLabel`), `BottomNavBar.tsx` (+ opens the composer for the current half),
  `hooks/useFeed.ts`, `hooks/useMeta.ts`, `lib/api.ts`, `lib/format.ts`, `lib/photoUpload.ts`
  (generalised; profile path unchanged), `lib/queryClient.ts`, `lib/storage.ts`,
  `constants/theme.ts` (section accents, confession, skeleton tokens), `types/index.ts`.

#### Testing — actually run

- `npm run smoke:sections`: **112/112** (own API instance on :4300, uploads off, `DB_POOL_MAX=2`):
  legacy contract; backfill; section/image rules via API and raw SQL with positive controls
  (UniLearn photo, 16:9, text-with-image, poll in UniLife, confession in UniLearn, section move,
  forged department overwritten); confession payloads contain no author id/name/email anywhere,
  excluded from author lists (also for the author), never sent to legacy clients, aliases stable
  per post / different across posts / "Author", 6th in 24 h = 429 while others can still post,
  cannot be turned into a named post; meetups (self-join 403, **3 racing for 1 spot -> exactly 1,
  others 409**, idempotent join, leave, close, expired); teams (request/duplicate/list 403/no
  emails/pending count author-only, **2 accepts for the last place -> exactly 1, other 409**,
  auto-close, JOIN_REQUEST row refreshed, JOIN_ACCEPTED row, decline once); hackathon (places =
  cap - current, withdraw + re-ask, fills and closes, members shown); department filter (mine /
  all / specific / Law vs Engineering, paging 2-at-a-time equals one page); double-tap like path
  idempotent; no internal errors in the API log.
- `npm run smoke:features`: **170/170** on the new code (own instance, `DB_POOL_MAX=2`).
- `npx tsc --noEmit` clean in both projects; `npm run build` OK; `npx expo export --platform android`
  bundles (3650 modules, 6.4 MB).
- **`npm run smoke`: 34/37** - the 3 comment checks fail with `Connection terminated unexpectedly`
  / `EMAXCONNSESSION (pool_size 15)`. See "Blocked / open issue" below. Baseline (Phase 0, before
  any change) was 37/37.

Not tested (be explicit): nothing was run in a browser or on a device this phase - the web
build needs the API, and the API was starved of database sessions (below). So the switcher
animation, double tap, skeletons, composer forms and 360 px layout are type-checked and bundled
but **not seen**. No real photo upload to Cloudinary was made (suite runs with uploads off);
the incoming-transformation crop is untested against the real account.

#### Blocked / open issue — Supabase session pooler saturated

During this phase the Supavisor session pooler sat at its **15-session cap** (`pool_size: 15`).
Only the dev server's 5 connections came from this machine; the rest were idle Supavisor
sessions with no local owner (`pg_stat_activity`). While saturated, any request that needs a
fresh pooler session waits ~19 s and dies (`Connection terminated unexpectedly`) or gets
`EMAXCONNSESSION`. `npm run smoke`'s comment step reproducibly hits this. **Unresolved question:**
baseline code at `3f92875` once passed 37/37 against the migrated DB on a separate instance while
the new code failed at the same step moments later, so a real regression in the comment path has
**not** been ruled out; later probes of each individual query all succeeded. Next session: with
the pooler drained (restart the dev server; check `select count(*) from pg_stat_activity where
application_name = 'Supavisor'`), run `smoke` against baseline and new code alternately with the
same `DB_POOL_MAX`. If it persists, look at the extra pooler sessions per request, and consider
the transaction pooler for the API or raising the Supabase pool size.

#### Remaining issues / TODOs

- The pooler issue above (highest priority).
- Manual UI pass (web 360 px + a real Android phone): switcher, both feeds, department chips,
  double tap vs single tap, heart animation, "Join Discussion" label fitting next to Like/Uprank/
  Share/Delete at 360 px, composer forms, join-request screens, skeletons.
- A photo uploaded but never posted is orphaned in Cloudinary (post creation is what confirms it).
  A periodic sweep of `unilife/posts/` against `posts.imagePublicId` would fix it.
- iOS / web 4:5 photos are centre-cropped (no drag-to-frame) - only Android's system cropper frames
  4:5. A custom cropper needs gesture-handler + image-manipulator (native rebuild).
- No admin tooling for confessions at the time of phase 11. Since phase 13 the hardcoded admin can remove any
  post, confessions included (they become "Deleted by Admin" tombstones and stay anonymous).
- Replies on your own confessions do not appear under Activity's "Replies on your posts" (author
  lists exclude confessions by design).

### Phase 12 — UI redesign: design system, dark mode, motion, lists (3 October 2026)

Branch `ui-redesign`, cut from `feature/unilife-unilearn`. First commit `e6e36f0` is a **baseline
snapshot** of the then-uncommitted working tree (components/ui kit, skeletons, memoized feed and
chat rows, css-interop crash fixes, message-request card) so every redesign commit can be reverted
on its own. **Scope: presentation only** - no change to hooks, contexts, types, `lib/api`, routes,
navigation structure or the backend (verified with `git diff e6e36f0..HEAD`).

User decisions: keep the **warm brown / orange** palette (not re-based on the navy + gold logo);
install the native libraries (one rebuild); use the new logo in Home.

#### Libraries (all via `npx expo install`, SDK 57 versions)

| Package | Version | Why |
|---|---|---|
| `react-native-gesture-handler` | ~2.32.0 | Required by the bottom sheet and toasts; app root is a `GestureHandlerRootView` |
| `@shopify/flash-list` | 2.0.2 | Recycling lists (v2 is pure JS on the New Architecture) |
| `expo-image` | ~57.0.5 | Disk + memory image cache, fade-in transitions |
| `expo-haptics` | ~57.0.3 | Haptics vocabulary in `lib/haptics.ts` |
| `expo-blur` | ~57.0.3 | Installed for glass surfaces; **not used yet** (see below) |
| `expo-linear-gradient` | ~57.0.2 | Welcome wash, profile covers, skeleton shimmer |
| `@gorhom/bottom-sheet` | ^5.2.14 | `components/ui/sheet.tsx` |
| `sonner-native` | ^0.27.0 | Toasts (`lib/toast.ts`, `<AppToaster/>` in the root layout) |
| `@expo-google-fonts/inter` | ^0.4.2 | Inter 400-800, **linked natively** by the `expo-font` config plugin in `app.json` as one family, so `fontWeight` picks the right file; no runtime font loading, no splash hold. Web gets a sans-serif fallback stack |

Not added: `lottie-react-native` (would need third-party animation files; the double-tap heart
already runs in Reanimated), `moti` (redundant with Reanimated 4).

#### Design system - `theme/`

- `theme/tokens.ts` is the **single source of truth**: light and true-dark warm palettes (every
  text level checked against WCAG AA; white text failed on the bright dark-mode accents, so
  `onAccent` is dark ink in dark mode), spacing (4-pt), radius, Inter type scale, `elevation`
  presets that match on iOS and Android, motion durations and springs.
- `theme/ThemeProvider.tsx` sets the palette as NativeWind CSS variables (`vars()`) on one root
  view, following the system scheme (`darkMode: 'media'`), and gives React Navigation matching
  colours. `useTheme()` returns `{ scheme, isDark, colors }` for icon props and inline styles.
- `tailwind.config.js`: every colour is `rgb(var(--token) / <alpha-value>)` (opacity modifiers
  work). New classes: `bg-notice`, `text-subtle`, `text-on-accent`, `bg-like-soft`, `bg-scrim`,
  `bg-confession-soft`, `bg-tag`, `bg-navbar`... `global.css` no longer holds colours.
- `constants/theme.ts` `COLORS` is **deprecated**, derived from the light palette, and no longer
  used by any component. A codemod replaced every hex Tailwind class and every `COLORS.*` in
  `app/` and `components/` with tokens / `useTheme()`.

#### Components (same props as before unless noted)

- `components/ui/pressable-scale.tsx` (new): press scale-down on the UI thread (90 ms in, spring
  out), optional haptic on press, off with reduce motion. `Button` is built on it (filled variants
  give a light haptic; 44 pt default height; theme spinner). Used for cards, chips, rows.
- `Input` / `Textarea`: brand focus border, themed placeholder / selection. `Switch`: spring thumb,
  colour cross-fade, selection haptic. `Text`: Inter. `Card`: 20 px radius.
- `SkeletonBlock`: one gradient shimmer per block (was a pulse).
- `components/ui/sheet.tsx` (new): controlled (`visible` / `onClose`) gorhom bottom sheet, content
  sized up to 85%, swipe / backdrop / Back to close. `FeedFilterSheet` uses it. `DateField` keeps
  its Modal (its scrolling columns would fight the sheet's pan gesture).
- `Avatar`: expo-image over the initials (fade-in, cache), a failed URL falls back to initials, and
  it requests a Cloudinary rendition at ~3x its size (a 44 px avatar was downloading 3072 px).
- `InteractionButtons`: like / uprank icon springs when turned on (never on mount), counts slide in
  on change (not on mount), medium haptic on / light off. Double tap like has the same haptic.
- `PostBlocks` photo: expo-image with fade-in. `BottomNavBar`: same geometry and behaviour, theme
  tokens, Inter labels, haptics, unread dot pops. `SectionSwitcher`: haptic; `useSectionMeta()`
  resolves a half's accent for the current scheme (`SECTION_META` kept for compatibility).
- `components/BrandMark.tsx` (new): the UniConnect logo, from `assets/images/uniconnect-logo.jpg`
  (288 px / 21 KB rendition of the 735 KB `UniConnectIcon.png`, which stays the launcher icon).
- `StateViews` fade in; `lib/toast.ts` for non-blocking outcomes (post deleted, could not open a
  person, could not leave a group) - decisions stay native `Alert`s.

#### Screens

Home (logo header), auth (gradient welcome with staggered entrance, logo on sign-in, verify boxes
shake + error haptic on a wrong code), Chats / Activity (large-title headers), Profile and other
users' profiles (gradient cover, overlapping avatar), chat (grouped bubbles with tails, new bubbles
animate in - history never does), drawer / About / Settings (logo, tokens, haptics), composer,
registration and chat headers matching `ScreenHeader`. Everything else is themed through the
shared components and the codemod.

#### Lists

FlashList for the Home feeds, the Profile tab's posts, Activity and the Chats inbox
(`getItemType` = post type). **Recycling reuses a card for another post**, so every block with
per-post state (quiz pick, pending vote / join, errors, photo failure, heart burst, reaction pop)
is keyed by `${post.id}:<block>` inside `PostCard`. Kept on FlatList on purpose: the chat thread
(inverted), comments and other users' profiles (driven by the keyboard-reveal logic).

#### Bugs found and fixed along the way

- Conditional `active:` / `shadow-*` classes make NativeWind remount the view and crash in dev with
  "Couldn't find a navigation context" (fixed in create-post's type and audience chips, DateField,
  PostCard, the chat bubble and a segmented option).
- Reanimated's `Animated.View` ignores `className` - layout classes on it were silently dropped.
- Duplicate sibling keys in `PostCard` (caught in the web build).

#### Verification actually performed

- `npx tsc --noEmit` clean after every commit; `npx expo export --platform android` bundles
  (4044 modules, 7.3 MB Hermes bytecode, was 6.7 MB).
- Web build (390x844, light and dark) against a second local API instance on :4200 with photo
  upload off, signed in as a throwaway `smoke.student.*` account (removed afterwards with
  `npm run db:clean-test`): welcome, sign-in, verify (OTP), registration, Home feed (FlashList,
  photo + avatar fade-in, logo), filter button, Chats, Profile, comments, composer, people search.
- **Not verified:** anything on a device (the branch needs a rebuild first); Reanimated
  animations and the bottom sheet *presenting* could not be watched, because the hidden browser
  pane runs no `requestAnimationFrame` (the sheet mounts inside one) - confirmed with a probe; the
  code paths are type-checked and bundled. iOS not built.

#### Rebuild steps (required before running this branch)

From the short drive (Windows path limit, see the release-build note): `subst W: <repo>\SRM_SocialNetwork`,
`cd W:\`, `npx expo prebuild --platform android` (applies the expo-font plugin and links the new
native modules into the existing `android/`), then `npx expo run:android` (or `--variant release`).
Running this branch on an old dev client crashes on the first native module it meets (expo-image).

#### Needs a decision / not built

- Brief items that would invent features (Progress rule: no fake data): stories bar + viewer,
  online dots, save button, multi-image carousel, typing indicator, swipe-to-reply, followers /
  following screens, password fields, a separate explore screen. The create-post FAB is the tab
  bar's centre button.
- Blur / glass tab bar and headers: `expo-blur` is installed but not applied - the tab bar's SVG
  cut-out shape would need a masked blur; headers are solid. Parallax profile cover: static cover
  only (wiring scroll offset into the header touches the navbar's scroll handling).
- Floating-label inputs: screens already have labels above fields; a floating label would change
  every form's markup.
- Custom pull-to-refresh indicator: native `RefreshControl` kept (plus a haptic).

**Rollback:** every step is its own commit on `ui-redesign` (`git log e6e36f0..HEAD`); revert
individual commits, or abandon the branch - `feature/unilife-unilearn` is untouched.

### Phase 13 — Admin role and deleting chats (3 October 2026)

Branch `ui-redesign` (on top of phase 12). User decisions: the admin is **one hardcoded email**,
`sanskarbhadani.tuff17@gmail.com`, and since that is a Gmail address (refused at sign-in by the
university-domain rule) it gets a **single hardcoded exception**; "delete chat" deletes **for
everyone**.

| Question | Decision | Why |
|---|---|---|
| Where the admin is defined | `Backend/src/config/admin.ts` (`ADMIN_EMAILS`, `isAdminEmail`). No table, no column, no endpoint grants it | The user asked for it hardcoded; nothing at runtime can give it away or escalate it |
| Admin sign-in | `resolveVerification` lets exactly that address in as a VERIFIED_STUDENT of the live university (SRMUH); every other non-university address is still refused. The app's sign-in pre-check mirrors the address (`SRM_SocialNetwork/constants/admin.ts`, grants nothing) | Keeps the domain rule intact for everyone else |
| How clients learn it | `isAdmin` on the own user, post / comment authors, user cards and chat participants - computed from the email in the serializers; the email is still never serialized | Same pattern as the Faculty badge: identity from the server, no client flag |
| Admin deleting a post | Same `DELETE /posts/:id`. Author: soft delete as before. Admin on someone else's post: sets `posts.removedByAdminAt` (migration `20261003000000_admin_removal`); the post stays listed as a "Deleted by Admin" tombstone with title, text, tags, photo (also destroyed on Cloudinary), options and details withheld from the payload; likes / upranks / votes / quiz answers / comments / meetup joins / team requests on it get 409 (`assertPostWritable`); its comments are not listed; notifications show "Deleted by Admin" | The user wanted removed posts visible as "Deleted by Admin" |
| Delete chat | `DELETE /conversations/:id`: a direct chat by either member, a group only by its OWNER (403, "leave instead"), non-members 404. Members and messages go by the existing cascades; the accepted request's `conversationId` becomes NULL, which the request flow already treats as "start over"; `conversation.removed` is published to every former member | "For everyone", per the user |
| Golden look | Gold tokens (`admin`, `adminSoft`, `adminBorder`, `adminBadge`, `adminBadgeInk`, `adminGlow`; light + dark, AA-checked); `AdminBadge` (crown); gold avatar ring (`<Avatar admin>`) | Profile, posts and comments, as asked; also people rows and the chat header |

Mobile: `components/AdminBadge.tsx`, `components/confirmDeleteChat.ts` (one confirmation for the
inbox long press and the chat header's trash button), `useDeleteConversation` and
`useRemovePostAsAdmin` hooks, `api.deleteConversation`, `PostCard` (gold border + glow on the
admin's posts, tombstone, admin remove action with a confirmation), comments (gold bubble),
Profile / other profiles (gold cover, ring, badge). A chat deleted by the other side while open
closes itself with a toast.

**Verified:** `npm run smoke:admin-chat` **21/21** (new; non-admin Gmail still refused, isAdmin on
payloads without emails, non-author non-admin delete 403, author delete unchanged, direct chat
deleted for both by either member, pair can start over, group delete owner-only, outsiders 404);
regression `smoke:chat` **102/102** and `smoke:sections` **112/112**; `resolveVerification` for the
admin address (any letter case) -> SRMUH / VERIFIED_STUDENT, another Gmail -> refused; drift empty
after the migration; `tsc` clean in both projects; Android bundle builds. Test accounts removed
(`db:clean-test`). **Not verified:** signing in as the admin and removing a post end to end (that is
the owner's real account - first sign-in will create it), and the UI on a device.

### Phase 14 — Production deploy, OTP email, app polish, deleting messages (4 October 2026)

Branch `ui-redesign`, which is now also `main` on GitHub (`sanskar-srm/UniConnect`).

#### Deployment (Railway + EAS)

- **API on Railway:** `https://uniconnect-production-7bc7.up.railway.app` (API at `/api/v1`, health at
  `/health`). Railway auto-deploys **`main`**. It had been running the initial commit, which caused
  `No route matches PUT /api/v1/users/me/profile`. Fixed by pushing `ui-redesign` and fast-forwarding `main` to it.
- **Railway variables fixed:** `DATABASE_URL` held a copy of the JWT secret instead of a Postgres URL
  (health showed `database: down`); it now references Railway's Postgres (`${{Postgres.DATABASE_URL}}`).
  JWT secrets were regenerated (they had been pasted in chat). Also set `NODE_ENV=production` and
  `TRUST_PROXY=true` (Railway is behind a proxy), and corrected `SEED_UNIVERSITY_NAME`. The pre-deploy
  command should be `npx prisma migrate deploy`. **Production now uses Railway Postgres, not Supabase**;
  local development still points at the Supabase dev database.
- **Mobile → production API:** `SRM_SocialNetwork/.env` sets `EXPO_PUBLIC_API_URL` to the Railway URL
  (it must include `https://`, otherwise `fetch` treats it as a relative path and chat gets no `wss://`).
  Comment it out to go back to the auto-detected local API.
- **EAS:** project `@sanskar0810/UniConnect` (projectId `124e7ef7-7623-467a-87d4-cc2d01cfc6a1`, in
  `app.json`). New `eas.json`: `preview` (internal APK for testers), `production` (AAB, auto-increment).
  Both bake in the Railway API URL, because EAS uploads skip the gitignored `.env`.
  Build a test APK with `npx eas build -p android --profile preview`. Android package
  `com.sanskar0810.SRM_SocialNetwork` cannot change after the first Play Store upload. **Renamed on 13 Oct 2026 to
  `com.sanskar0810.uniconnect`** (before any store upload) - see phase 18b.

#### OTP email delivery

Railway blocks outbound SMTP (ports 25 / 465 / 587) on Free, Trial and Hobby plans, so every provider
sends over HTTPS. `EMAIL_PROVIDER` picks one; startup now fails with a clear message if the chosen
provider's variables are missing (`resend` included, which previously failed only on the first email).

| `EMAIL_PROVIDER` | File | Variables | Status |
|---|---|---|---|
| `brevo` | `services/email/brevo.provider.ts` | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` (a verified sender in Brevo), `BREVO_SENDER_NAME` | **Live in production**; emails confirmed received. Free tier 300/day. The log line carries Brevo's `messageId` |
| `gmail` | `services/email/gmail.provider.ts` | `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER`, `GMAIL_FROM_NAME` | Built, not in use. Gmail API over HTTPS with an OAuth refresh token (~500/day). The OAuth app must be **published** (In production), or the token dies after 7 days |
| `resend` | `services/email/resend.provider.ts` | `RESEND_API_KEY`, `EMAIL_FROM` | Needs a verified domain |
| `console` | `services/email/console.provider.ts` | - | Logs the code (local dev) |

Subject and HTML for all providers live in **`services/email/template.ts`**. Known limitation: without
our own domain the sender is a `@gmail.com` address relayed by Brevo, which fails DMARC alignment, so
strict inboxes may junk or quarantine it. The real fix is a domain verified in Brevo.

#### OTP rate limiting (added on top of what existed)

The existing limits (5 requests and 10 verifies per 15 min per **email + IP**, 60 s resend cooldown,
5 wrong guesses per code) could be bypassed by changing IPs, or by spraying many addresses from one IP.
This burned the email quota. Two more buckets on `POST /auth/otp/request` (`middleware/rateLimit.ts`):
- `otpEmailLimiter`: 10 per hour per email, from any IP.
- `otpIpLimiter`: 40 per 15 min per IP, across any emails (sized for a campus Wi-Fi NAT).

Running every smoke suite back to back from one machine within 15 minutes can hit the IP bucket.
Restart the API between runs if it does.

#### Deleting single messages (new)

Deleting whole chats already existed (phase 13); deleting individual messages is new.
- `DELETE /conversations/:id/messages/:messageId` (`deleteMessage` in `chat.service.ts`): the
  **sender** can delete their own message; a **group owner** can delete anyone's in their group.
  Other members get 403, non-members 404, and an already-deleted message 404.
- It is a hard delete, **for everyone**, with no "message deleted" placeholder and no migration.
- New realtime event `message.deleted` updates open chats live, and `conversation.updated` refreshes
  the inbox preview.
- Mobile: **long-press a bubble → Delete** (`useDeleteMessage`, optimistic removal,
  `removeMessage` in `lib/chatCache.ts`). The long press is only enabled on messages the viewer may
  delete.

#### App polish

- **Home filter:** it works (server-side, by post type and topic, paged correctly), so it stays.
  The Topic group now shows only in **UniLearn**: UniLife's photos, meetups and confessions are always
  `GENERAL`, so a topic filter there could only ever return nothing.
- **Post count removed** from the Home feed header.
- **Refresh spinner only on a manual pull:** new `hooks/useManualRefresh.ts`. Background refetches
  (polling, focus, invalidation) are silent now. Applied to Home (both halves), Chats, Activity,
  Profile, other users' profiles and Message requests.
- **Manual dark mode:** Settings → Appearance (System / Light / Dark). The choice is stored under the
  `theme` preference and restored at launch. `ThemeProvider` exposes `preference` and `setPreference`
  and drives NativeWind's `setColorScheme`. `tailwind.config.js` switched `darkMode: 'media'` →
  `'class'`, because the media mode cannot be set by hand on web.
- **Smoother theme switch:** switching used to flip every colour at once. Now a full-screen veil in
  the destination background fades in (150 ms), the scheme swaps underneath it, and the veil fades
  out (280 ms). With "reduce motion" on, the switch is instant. This lives in `ThemeProvider`.

#### Fix: the Home filter sheet never opened

Reproduced on web: tapping the filter button did nothing, and later taps were ignored too, because
`visible` stayed true. `Sheet` (`components/ui/sheet.tsx`) wrapped `@gorhom/bottom-sheet`'s
`BottomSheetModal`. `present()` ran, but the modal never mounted its content (no `onChange`, no
`onDismiss`) with Reanimated 4.5 / worklets 0.10.
- **The fix:** `Sheet` is now built on `Modal` + Reanimated + `PanResponder`, the same pattern as
  `SideDrawer`. It has the same props, so callers did not change. It slides up over the `scrim`,
  sizes to its content up to 85% of the screen, and closes on a swipe down from the handle, a
  backdrop tap, or Back.
- **Colours inside a Modal:** on web a `Modal` is portalled outside the themed root view, so
  Tailwind colour classes lost their CSS variables (buttons and chips had no fill). `schemeVariables`
  is now exported from `theme/` and applied again inside the sheet. **Any future surface rendered
  in a `Modal` must do the same.**
- `@gorhom/bottom-sheet` is now only referenced by `BottomSheetModalProvider` in `app/_layout.tsx`.
  Both can be removed.

#### Verified

- `smoke:admin-chat` **29/29**, with 8 new message-deletion checks.
- `smoke:chat` regression **102/102**, against a local API on port 4200 and the dev database.
  `db:clean-test` was run afterwards.
- The three OTP buckets were exercised in memory: they block at request 6 (same email + IP), 11 (same
  email, rotating IPs) and 41 (one IP, many emails).
- Brevo and Gmail payloads were checked with stubbed HTTP. A real Brevo email was received.
- `tsc` is clean in both projects, and the Android JS bundle builds (`expo export -p android`).
- Filter sheet fix, on web against a local API with a `smoke.*` test account (removed afterwards):
  the sheet opens, choosing Polls → Show results leaves only the poll, and Clear filter and the active
  filter button show. The Appearance toggle switches light ↔ dark on web, and the veil removes itself
  afterwards. The veil timing was **not** observed, because the browser pane was hidden and
  animation frames were throttled.
- **Not verified on a device:** the Appearance toggle and its fade, long-press delete, the silent
  refresh, and the new sheet's swipe-to-close.

---

### Phase 15 - Home scroll jitter, smoother filter sheet, bento post types, splash screen (5 October 2026)

Branch `jitter-fixed` (from `ui-redesign`). Mobile only; no backend or database changes.

#### Fix: the Home feed jittered while scrolling

There were two causes, and only fixing both stopped it.
- **FlashList re-measured recycled cells.** Posts vary a lot in height (photos, polls, quizzes), so
  content shifted as cells were reused. `SectionFeed.tsx` now uses `FlatList` (window 11, batches of
  6, `removeClippedSubviews` on Android only), which measures each card once. A side effect fixed: a
  recycled photo card could keep "This photo could not be loaded" from another post. Chats,
  Activity and the Profile tab still use FlashList.
- **The controls above the feed resized it mid-scroll.** The switcher slimmed down (its height
  animated every frame) and the search bar was unmounted while scrolling. Each step changed the
  list's height, so the content under the finger jumped by up to ~60 px. In `app/(tabs)/index.tsx`
  the switcher, search bar and the "unverified" notice now **float over** the feed (absolute, `z-[2]`)
  instead of sitting above it. The feed and the people-search results are padded by `topInset`: the
  controls' **largest** measured height plus the notice height. Taking the largest means the
  switcher's own animation never changes the padding. Android's pull-to-refresh spinner gets
  `progressViewOffset={topInset}`.
- **Collapse rule:** collapsing now needs 40 px of travel in one direction (it was 8 px per scroll
  event). Reversing direction restarts the count, overscroll bounce is ignored, and switching sections
  resets it.

#### Smoother filter sheet (`components/ui/sheet.tsx`, `FeedFilterSheet.tsx`)

- **Opening:** the slide used to start in the same frame the `Modal` mounted, and slid the full
  screen height. Now it waits for the sheet's first layout and slides exactly the sheet's height
  (340 ms, curve `bezier(0.32, 0.72, 0, 1)`). The height is measured again on every open (UniLearn's
  sheet is taller).
- **Closing on "Show results":** the filter is now applied **after** the sheet has slid away, through
  the new `onClosed` prop. Applying it in the same commit as the close re-rendered the feed and
  stuttered the animation. Results therefore land about 240 ms later.
- **Drag to close** now uses react-native-gesture-handler on the UI thread instead of PanResponder.
  The sheet's content is wrapped in its own `GestureHandlerRootView`, because a `Modal` sits outside
  the app's. The backdrop fades as you drag.

#### Post type picker as bento tiles (`app/create-post.tsx`)

The chips are replaced by `TypePicker` / `TypeTile`: a tall tile for Post, the next two stacked beside
it, and the rest sharing the bottom row (each section offers 4 or 5 types). `TYPE_META` gained a
`blurb` (one line under the label) and a `tone` (palette keys). Post takes the section's colour.
Unselected tiles sit on their soft tint; the selected tile fills with its colour and shows a check.
Tiles use `PressableScale` with a selection haptic and are announced as radios. Only `style` changes
on selection (the css-interop rule below).

#### Splash screen

- **Native:** `assets/images/splash-icon.png` was still the Expo template placeholder. It is now the
  logo cropped to its round badge, generated from `UniConnectIcon.png`. It is 640 px on a transparent
  1024 canvas, so it fits Android 12's round splash-icon safe zone. `app.json`: background `#FAF7F2`,
  `dark.backgroundColor` `#0F0B09`, `imageWidth` 200. **Needs a native rebuild** to take effect.
- **Animated (`components/AnimatedSplash.tsx`):** this replaces the old spinner `SplashGate`. It calls
  `preventAutoHideAsync` at import and starts with the logo at the native splash's size (125 pt), so
  the hand-over is not visible. Then the logo lifts, the wordmark and "VERIFIED ACADEMIC NETWORK"
  rise in, and a halo pulses while the session loads. It exits only once the session is restored
  **and** the intro has played. The exit has two steps: the logo and words fade out (the logo
  swelling slightly), then the background fades. A plain cross-fade showed the splash logo and the
  welcome screen's logo overlapping. With "reduce motion" on, it only fades.
- **Root layout:** in `app/_layout.tsx` the splash keeps one fixed slot in the tree for both the
  loading and loaded states, so it is not remounted (which would replay the intro) when loading
  finishes.

#### Verified

- `tsc` is clean for every changed file.
- Splash, on web: the first frame is correct (cream background, logo centred) and the app goes on to
  `/welcome`. The animation was **not** observed: the browser pane was hidden, so animation frames
  were throttled.
- **Not verified on a device:** the Home scroll (both sections), the filter sheet's open, close and
  drag, the bento tiles (they need a signed-in account; not seen on web either), and the native
  splash (needs a rebuild).

### Phase 16 - Connections, post expiry, composer and profile changes (6 October 2026)

Branch `jitter-fixed` (on top of phase 15). Backend, database and mobile. **No new native
dependency** - the new date-time picker is plain React Native, so no rebuild is needed for it.
Nothing is committed yet (see "Commit" at the end of this phase).

#### What was built

- **Connect** on every other member's profile, beside **Message**: `Connect` -> `Request sent`
  (tap to cancel) -> `Connected` (tap to remove); `Accept` when they asked first (with Reject
  under it). Profiles show the member's count ("1 Connection", "68 Connections", "100+
  Connections") and, on someone else's profile, the **mutual connections** (avatars + names; tap
  for the full mutual list). The own Profile tab shows the own count.
- **Requests** reach the receiver in **Activity** (a "Connection requests" section with Accept /
  Reject) and as a notification row (live over the socket). Accept connects both ways and both
  counts change. **Reject** starts a **72-hour cooldown** for that requester, stored on the row
  (`cooldownUntil`) and enforced by the API (409, `details.reason = "cooldown"`). The rejected
  member is never notified; their button just shows a disabled "Connect" with "not available
  right now". Duplicates, self-connects and either-direction pendings are impossible (unique
  pair key + the service); if A asked B and B taps Connect on A, it is accepted on the spot.
- **Unchanged on purpose:** posts stay visible to everyone; being connected does **not** open
  messaging - the Message button still goes through a message request, exactly as before.
- **Feed:** a user-with-tick icon next to the name of a post's author who is one of your
  connections (never on your own posts or confessions); a **From: Everyone | Connections** group
  in the Home filter sheet (default Everyone); and **pinned new posts**: when a connection posts,
  the server pushes `post.created` to their connections only, and the app pins the post at the
  top of that half of Home, labelled "New from a connection", until the next pull-to-refresh.
- **Activity:** connection requests (Accept / Reject), "X wants to connect", "X accepted your
  connection request", **"X liked your post"** (one row per post naming the latest liker; tap
  opens the post, the avatar opens the profile), "your team is full", "your post will be removed
  at ...", "your post was removed automatically". Existing rows are unchanged.
- **Post expiry and automatic removal** (backend sweeper, see below):
  - *Anyone up for?* meetups: shows **"Event has started"** once the start time passes, the
    author is notified at the start, and the post is removed **30 minutes after the start**, with
    a notice afterwards.
  - *Polls and MCQ quizzes*: the author picks when voting closes (1 hour, 6 hours, 1 day
    (default), 3 days, 1 week, or a date and time; the server allows 5 minutes to 30 days). At
    close: no more votes, **final results for everyone** (a quiz reveals its answer), the author is
    notified, and the post is removed **1 hour later** (the grace window), with a notice.
  - *Find Teammate and hackathon posts*: when the last place is taken the form closes (as before)
    and the author gets **"your team is full"**; if it stays full, the post is removed **1 hour
    later** (warning 10 minutes before, notice after). If a member **leaves** before that (new
    "Leave" button for accepted members), the post reopens and the removal is **cancelled**; filling
    again starts a fresh hour.
- **Composer:** the meetup time is a new **date-and-time wheel picker** in a bottom sheet (day /
  hour / minute / am-pm, presets "In 1 hour", "This evening", "Tomorrow morning", "This weekend";
  default an hour from now) - the 36 time chips are gone. Polls and quizzes get the "Voting closes
  after" choice. In UniLearn, **Hackathon** is one tile with two options, **Host Hackathon** and
  **Find Teammate**, and shows no category chips. Find Teammate asks **"Find teammate for what?"**
  (Research, Group Project, Hackathon, Competition, Startup, Other + your own words), stored on the
  post and shown on the card ("For: Research").
- **Profile:** **graduation year removed** everywhere (column dropped). **Date of birth is required
  for students** (registration and Edit Profile; server-enforced); students registered before
  this are **not locked out** - they get a toast once per launch and a "Add your date of birth"
  button on the Profile tab until they add it (`needsDateOfBirth` on `/auth/me`), and their next
  profile save must include it. **Bio** is editable (optional, 200 characters, counter), validated
  by the API and a CHECK, shown on both profile screens.

#### Design decisions and assumptions (confirm the starred ones)

| Question | Decision | Why |
|---|---|---|
| Data model | `connections`: one row per unordered pair (`pairKey` UNIQUE, canonical), `requesterId`, `receiverId`, `status`, `respondedAt`, `cooldownUntil`. Cancel / remove delete the row; a rejected row is kept for the cooldown and reused when the pair starts over | Same proven pattern as `message_requests`; duplicates impossible at the database level, also under races |
| \* Who waits after a rejection | Only the requester, for 72 h. The person who rejected may send a request any time | Mirrors message requests; stops reject-and-resend spam without a block list |
| \* What "unavailable" shows | A disabled Connect button and "Connecting with X is not available right now. Try again in a few days." No date, no "declined" | Brief: neutral wording, no shaming. The API error does carry `retryAfter` for clients that need it |
| Count cap | The server counts at most 100 rows (`count({ take: 100 })`) and returns `{ count: min(n,100), capped }` everywhere - other people, the member themselves, `/connections/summary` | Brief: exact counts above 99 are never computed, let alone sent |
| Privacy of the network | No endpoint lists anyone's connections, the caller's included. Mutuals are an SQL `INTERSECT` of the two members' accepted connections, inactive accounts left out | Brief |
| Connection badge | `viewer.isConnection` on each post, one batched query per feed page; always false on confessions and your own posts | A badge on a confession would unmask its author |
| Connections filter | `GET /posts?from=connections`: `authorId IN (my connections)` and **never confessions** | Same reason |
| \* Pinned posts | Realtime only: `post.created` goes to the author's connections after the commit (never for confessions; a department announcement only to connections in that department). The app keeps up to 5 pins per half in memory, hidden while a type / topic filter is on, cleared by pull-to-refresh, sign-out and an app restart | "Until the feed is refreshed"; a member who was offline sees the post in the normal (newest-first) order instead |
| Notifications without a post | `notifications.postId` nullable + `connectionId`; CHECK one of the two. **Old installed builds** would crash on a row without a post, so `GET /notifications` (and the unread count) return only the original three types unless the client sends `scope=all` - the new app does | Additive, backward-compatible API |
| \* Like notifications | One row per post (`(recipient, type, post)` unique), refreshed to the latest liker and marked unread again; unliking leaves it; liking your own post notifies nobody | Avoids a row per like |
| Expiry engine | A **database-driven sweeper** in the API process (`EXPIRY_SWEEP_INTERVAL_MS`, default 60 s). Each step claims rows with `FOR UPDATE SKIP LOCKED` and writes its notification in the same transaction | Idempotent, safe with several instances, survives restarts (all state is on the row); no new infrastructure on Railway |
| \* Poll grace window | 1 hour after close; the author is notified at close | Long enough to see final results; documented in `src/config/expiry.ts` |
| \* Meetup warning time | At the start ("event has started, removed at ...") rather than 10 minutes before removal; teams warn 10 minutes before | The start is the more useful moment for a 30-minute window |
| \* Meetups without a time | Still allowed (older clients send none); never removed automatically. The new composer pre-fills a time | Backward compatibility |
| Team "full" | The existing trigger already closes the form when full, so TEAM_FULL says the form is closed. The trigger now also stamps `fullAt` and the 1-hour schedule; a member leaving a full team reopens it and clears everything | The cancel-on-withdraw rule lives in the database, so no code path can skip it |
| \* "Someone withdraws" | An **accepted member leaving** (new `DELETE /posts/:id/participation` for team / hackathon). Withdrawing a *pending* request never changed fullness | A pending request does not hold a place |
| Existing content | Backfill only schedules meetups that have not ended; already-full teams and past meetups were **not** scheduled | Nothing existing is removed by surprise when the migration lands |
| \* "Host Hackathon" | The existing `HACKATHON` type (lead a hackathon team: date, mode, team size, roles). "Find Teammate" is the existing `TEAM` type, now inside the Hackathon tile, so UniLearn shows 4 tiles. `/meta/post-types` is unchanged | Brief: two options under Hackathon; no new post type needed |
| Team topic | Hackathon posts are filed under `HACKATHONS`; Find Teammate under the topic that fits the purpose (Research -> RESEARCH, Group Project / Startup -> PROJECTS, Hackathon -> HACKATHONS, Competition -> EVENTS, Other -> GENERAL) | No category chips, but the UniLearn topic filter keeps working |
| Date-time picker | JS wheels inside the existing `Sheet` (no `@react-native-community/datetimepicker`) | A native picker needs a rebuild; this behaves the same on Android, iOS and web |
| \* Graduation year | Column **dropped** (it was empty on the dev database). Older app builds that still send it at sign-up are fine (zod strips the field) | Brief: remove completely. **Production data in it, if any, is lost** |
| DOB for existing students | Not a registration gate: toast once per launch + a Profile button; the next save must include it | Brief: prompt, do not break login or access |
| Transaction budget | Interactive transactions in post / connection / expiry code now get `{ maxWait: 10 s, timeout: 20 s }` (as the message-request accept already had) | Against the remote Supabase pooler a post insert took 5.2 s once in testing and failed the 5 s default |

#### Database - migration `20261006000000_connections_expiry`

Details in `Backend/DATABASE.md`. Summary: enum `ConnectionStatus`; 6 `NotificationType` values;
table `connections` (2 FKs, 3 CHECKs, unique pair key, 2 indexes, RLS forced); `notifications.postId`
nullable + `connectionId` (FK cascade, unique, CHECK subject); `posts.expiresAt`, `fullAt`,
`autoDeleteAt`, `autoDeleteWarnAt`, `autoDeleteWarnedAt`, `autoDeletedAt` (+2 indexes, 2 CHECKs);
`users_bio_check`; **dropped** `users.graduationYear`; `post_participants_count()` rewritten (full ->
schedule, member leaves -> reopen + cancel); meetup backfill; `prisma/rls.sql` includes `connections`.
Dry-run with its rollback in `BEGIN ... ROLLBACK`, applied `--whole`, recorded, drift empty.
**Rollback:** `rollback.sql` in the migration folder (see DATABASE.md).

#### API (all authenticated; writes need a verified account)

| Endpoint | Contract |
|---|---|
| `POST /connections` `{ userId }` | `request_sent` (201) / `request_pending` / `connected` / `already_connected`; 409 cooldown |
| `POST /connections/:id/accept` · `/reject` | Receiver only (404 otherwise); 409 when already answered |
| `DELETE /connections/:id` | Cancel own pending request, or remove a connection (either member) |
| `GET /connections/requests` · `/summary` | Incoming pending requests; own capped count + pending count |
| `GET /users/:id` | + `connection`, `canConnect`, `connectionCount { count, capped }`, `mutualConnections { count, preview }` |
| `GET /users/:id/mutual-connections?limit=` | Intersection only |
| `GET /posts` | + `from=connections`; posts gain `viewer.isConnection`, `expiresAt`, `autoDeleteAt`, `poll.closed`, `quiz.closed`, `details.purpose` / `purposeOther` |
| `POST /posts` | POLL / QUIZ + `expiresAt`; TEAM + `purpose`, `purposeOther` |
| `DELETE /posts/:id/participation` | Also: an accepted member leaves a team / hackathon |
| `POST /posts/:id/vote` · `/answer` | 409 once closed |
| `GET /notifications` · `/unread-count` | + `scope=all` (see above); rows gain `connection`, `post.deleted`, `post.autoDeleteAt`; `post` may be null |
| `PUT /users/me/profile` | Students must send / keep `dateOfBirth`; + `bio` |
| `GET /auth/me` | + `needsDateOfBirth`; `graduationYear` gone (also from user cards) |
| Realtime | + `connection.updated { userId }`, `post.created { postId, section, authorId }`; `notification.created.postId` may be null |

New env var (optional): `EXPIRY_SWEEP_INTERVAL_MS` (default 60000; 0 turns the sweeper off on
that instance). New limiter: `connectionLimiter` (120/h per user).

#### Files

- Backend new: `prisma/migrations/20261006000000_connections_expiry/{migration,rollback}.sql`,
  `src/config/expiry.ts`, `src/services/connection.service.ts`, `src/services/expiry.service.ts`,
  `src/routes/connection.routes.ts`, `scripts/connections-smoke-test.ts` (`npm run smoke:connections`).
- Backend changed: `prisma/schema.prisma`, `prisma/rls.sql`, `src/index.ts` (starts / stops the
  sweeper), `src/config/env.ts`, `src/lib/serializers.ts`, `src/services/post.service.ts`,
  `src/services/notification.service.ts`, `src/services/user.service.ts`,
  `src/services/profile.service.ts`, `src/services/auth.service.ts`, `src/schemas/{post,profile,auth,chat}.schema.ts`,
  `src/routes/{index,chat,notification,post}.routes.ts`, `src/realtime/hub.ts`,
  `src/middleware/rateLimit.ts`, `scripts/smoke-kit.ts` (students register with a date of birth),
  `scripts/feature-smoke-test.ts` (same, plus a "no date of birth" case), `package.json`,
  `README.md`, `DATABASE.md`, generated client.
- Mobile new: `components/ConnectionUI.tsx` (Connect button, note, count + mutuals, mutual sheet),
  `components/DateTimeField.tsx`, `hooks/useConnections.ts`, `lib/pinnedPosts.ts`, `lib/confirm.ts`.
- Mobile changed: `app/user/[id].tsx`, `app/(tabs)/profile.tsx`, `app/(tabs)/notifications.tsx`
  (rewritten), `app/create-post.tsx`, `app/_layout.tsx` (DOB reminder), `components/SectionFeed.tsx`
  (pins, Connections empty state), `components/FeedFilterSheet.tsx`, `components/AuthorHeader.tsx`,
  `components/PostCard.tsx`, `components/PostBlocks.tsx` (event started, removal notices, team
  purpose, Leave), `components/PostChoices.tsx` (closes / ended), `components/ProfileForm.tsx`,
  `components/UserResultRow.tsx`, `context/RealtimeContext.tsx`, `hooks/useFeed.ts`, `lib/api.ts`,
  `lib/format.ts`, `lib/profileValidation.ts`, `lib/queryClient.ts`, `types/index.ts`.
- `.claude/launch.json` (untracked): + `api-smoke` (API on :4500, uploads off) and
  `mobile-web-smoke-api` (web build on :8092 against it).

#### Verification actually performed

- `npm run smoke:connections`: **153/153** (run twice, the second after the transaction change).
  Covers: self-connect 400; request, repeat = `request_pending`, one row; incoming / outgoing views;
  Activity list without emails; CONNECTION_REQUEST row with `post: null`, hidden from old clients
  (list and unread count); both tapping at once -> one ACCEPTED row; 5 concurrent -> one row;
  outsider / sender cannot accept (404); double accept 409; CONNECTION_ACCEPTED; reverse tap
  auto-accepts; counts on both sides; rejection stores exactly 72 h, neutral `{"status":"unavailable"}`,
  409 with `reason: cooldown` and no "reject" wording, no notification to the requester; cooldown
  over -> request again reusing the row; the rejecter may ask any time; receiver cannot delete a
  pending request (409); stranger 404; cancel removes the row and its notification; remove drops
  both counts; mutuals = exactly the intersection; profile never names non-mutual connections or
  emails; no list endpoint exists (404); counts 99 -> 99, 100 -> 100+, 104 -> 100+ and "104" never
  in the payload, also for the member; realtime `post.created` reaches a connection and not a
  stranger, never for a confession; badge true / false / never on confessions or own posts;
  `from=connections` correct, empty without connections, default feed unchanged; like rows (one per
  post, latest liker, none for self, hidden from old clients); poll / quiz expiry limits (1 min and
  40 days refused, none = never), schedule = close + 1 h, final results to non-voters after close,
  late vote / answer 409, warning exactly once across sweeps, still up in the grace window, removed
  (soft delete + `autoDeletedAt`), one POST_EXPIRED that outlives the post, warning row hidden, gone
  from feeds; meetup schedule = start + 30 min, "started", warning, removal, no time = never; a
  removal missed while "down" happens without a stale warning; team purpose rules; team fills ->
  CLOSED + 1 h timer (warning 10 min before) + TEAM_FULL; warned, then a member leaves -> reopened,
  schedule cleared, request WITHDRAWN, sweeper leaves it alone; leaving twice harmless; refill ->
  fresh timer -> removed; leaving after removal 404; hackathon fill + leave cancels; student
  registration without DOB 400, with DOB OK; existing student without DOB -> `needsDateOfBirth`,
  still reads the feed, next save 400; a student cannot clear DOB; faculty without DOB OK; bio 201
  refused, 200 trimmed and public, "" clears, omitted keeps; `graduationYear` absent from /auth/me,
  profiles and search; an old client sending it at sign-up still works; raw SQL: reverse duplicate,
  self, non-canonical key, cooldown on a non-rejected row, subject-less notification, `expiresAt` on
  a post, warning after removal, 201-char bio - all refused, each with a positive control; `anon`
  cannot read `connections`; no internal errors in the API log.
- Regression, all green: `smoke:features` **171/171** (170 + the new "no date of birth" case;
  13 checks first failed only because its student body had no date of birth - the intended rule),
  `smoke:sections` **112/112**, `smoke` **37/37** (the phase-11 pooler failure did not reproduce),
  `smoke:chat` **102/102**, `smoke:admin-chat` **29/29**, `smoke:profile` **75/75**.
  `npm run db:clean-test` afterwards; real data unchanged (9 users, 11 posts).
- `tsc --noEmit` clean in both projects; no new unused locals; `npx expo export --platform android`
  bundles (7.4 MB Hermes).
- Web build (390x844) against the :4500 API with throwaway accounts: Home badge on exactly the
  connections' posts; filter sheet "From" group -> only connections' posts with "Connections /
  Clear filter"; a connection posting via the API appeared **live, pinned** with "New from a
  connection"; Activity: request with Accept / Reject, like row, connection rows; Accept -> toast,
  section gone, row reads "is now connected with you"; another member's profile: "2 Connections",
  "Mutual: Diya", Connected + Message, no Graduation; Message still opens the message-request
  composer; a closed quiz shows "Quiz ended - final results - removed at ..."; an open poll
  "Closes in 6h"; UniLearn composer: 4 tiles, Hackathon -> Host Hackathon / Find Teammate, no
  category chips, the six purposes, Other -> text field; a poll published from the UI with "6
  hours" stored 6.00 h + 60 min grace; meetup "When?" pre-filled, wheel sheet with presets ("This
  weekend" -> Sat 10:00 am), Done writes the field; Edit Profile: required DOB, bio counter, bio saved.
- Found and fixed during that pass: a post insert timing out (5.2 s > 5 s) against the remote
  pooler -> transaction budget; wheel rows above the selection blank on open -> render through the
  selection and scroll on layout; accepted requests lingering in Activity until the refetch ->
  removed from the cache at once.
- **Not verified:** anything on a device; push (none exists - expiry notices arrive in Activity
  while the app is open); the DOB toast on a real pre-existing account (the server flag is tested);
  the realtime pin on a phone that was backgrounded (pins are only made while the socket is open).

#### Known limitations / follow-ups

- **Production migration:** Railway must run `npx prisma migrate deploy` (pre-deploy) for
  `20261006000000_connections_expiry` - confirm the pre-deploy command is set (phase 14 follow-up
  (c)). The dev Supabase database already has it. Deploy the API **before** shipping the new app
  build (the new app needs the new endpoints; the old app keeps working against the new API).
- Pins live in memory: an app restart or a missed socket event loses them (the post is still in
  the feed in normal order).
- Removal notices and "your team is full" are in-app only (no push infrastructure).
- The sweeper runs inside the API process: with the API asleep or down nothing is removed until it
  is back, then it catches up in one sweep (tested). 200 rows per step per minute.
- `GET /connections/requests` returns the newest 50; there is no paging yet.
- Counts include accepted connections with since-deactivated accounts (mutual lists exclude them).
- Pre-existing, seen while testing, not changed: on web, opening `/create-post?section=...` by URL
  while Home remembers the other half rewrites the section (Home's `setParams` reaches the focused
  route); the in-app + button is unaffected. `DateField` (date of birth) still uses a `Modal`
  without the theme variables on web (phase 14 note).

#### Commit

Not committed. Suggested split: (1) migration + backend + suites, (2) mobile. Use `git add -p` -
`SRM_SocialNetwork/app.json` and the three `uniconnect-icon-*.png` files were already modified /
untracked before this phase and are not part of it.

### Phase 16b - API start-up checks (7 October 2026, uncommitted)

Owner's change, recorded here so it is not lost (it was only in the project log book). `Backend/src/index.ts`
now starts in four logged steps: `[1/4]` a real database round trip (`connectDatabase()` in `db/prisma.ts`
runs `SELECT 1` and names the host when it fails - `$connect()` alone opens nothing with a driver adapter),
`[2/4]` a Cloudinary Admin API ping (`pingCloudinary()` in `lib/cloudinary.ts`; a failure only warns, uploads
are optional), `[3/4]` "Server started successfully", `[4/4]` a call to its own `/health`. A port already in
use now exits with a clear message. Side effect fixed in phase 17: the self-hosting smoke suites waited for
the old "listening" log line and would have timed out; they now accept "Server started" too. Not committed.

### Phase 17 - Legal & privacy, account deletion requests, push notifications (13 October 2026)

Branch `main` (on top of `2742f80`). Backend, database and mobile. **Adds a native module**
(`expo-notifications`) - push needs `expo prebuild` + a rebuild. A build without it still runs: `lib/push.ts`
loads the package lazily and reports push as unavailable (a top-level import crashed the old dev client with
"Cannot read property 'ErrorBoundary' of undefined" on every route - fixed). Uncommitted user edits that were already in the tree (`Backend/src/index.ts` start-up logging,
`db/prisma.ts`, `lib/cloudinary.ts`, `Working.pdf`, the log-book files) were left as they were; phase 17
adds three lines to `index.ts` (push dispatch + retention sweeper).

#### What was built

- **Legal documents** - one reusable `components/LegalDocumentScreen.tsx` (title, version, last-updated
  date, summary, table of contents that jumps to and opens a section, collapse / expand all, collapsible
  sections, data-item cards, package lists, unfilled `[PLACEHOLDER]`s highlighted, light + dark,
  accessibility roles / states) behind one route `app/legal/[doc].tsx`: `privacy`, `terms`, `data`
  (Data We Collect & Why) and `legal-notice` (IP, usage restrictions, infringement reporting, disclaimers,
  open-source attributions). Content is data in `content/legal/` (`entity.ts` holds the placeholders,
  versions, minimum age; `dataInventory.ts` is the audited list of every piece of personal data and feeds
  both the Data screen and the Privacy Policy; `openSourceLicenses.ts` is generated by
  `scripts/generate-licenses.js`). The documents are readable signed out, during the consent gate and in
  registration.
- **Consent** - sign-in screen checkbox ("I am 18 or older and agree to the Terms & Conditions and Privacy
  Policy", links to both, unticked by default, also gates Google sign-in). The accepted versions travel with
  the OTP verify and are recorded server-side (`user_consents`: versions, age confirmation, source, IP,
  user-agent, time; append-only by trigger). `/auth/me` carries `consent { required, current, accepted }`;
  the root navigator holds any account with `required` on `app/consent.tsx` (all accounts created before
  today, older builds, and everyone after a version bump). Signed-out / setup / consent states can all open
  the documents.
- **Minimum age 18** (was 15) on both sides (`MINIMUM_AGE_YEARS`), because India's DPDP Act needs verifiable
  parental consent for under-18s. 0 dev accounts are under 18. **Decision to confirm.**
- **Account deletion requests** - Settings -> Account -> Delete my account: what is deleted vs. kept and why
  -> emailed re-authentication code (`OtpPurpose.REAUTH`, refused by the sign-in endpoint) -> optional reason
  -> final confirmation -> `deletion_requests` row (PENDING). One open request per user (database-enforced),
  status shown in the app and in Settings ("Pending"), cancel while pending, acknowledgement email (every
  email provider gained a generic `sendEmail`). Nothing is hard-deleted.
- **Admin API for the deletion dashboard** (`/admin/deletion-requests`, admins = `config/admin.ts`, others
  404): list (filter by status, oldest first, cursor), get, `approve`, `reject` (note required, shown to the
  user), `complete` (deactivates the account, revokes sessions, removes push tokens). Transitions are
  conditional updates, so two admins cannot both succeed.
- **Push notifications** - `expo-notifications` + Expo's push service (FCM / APNs behind it).
  - App: `lib/push.ts` (permission states incl. permanently denied, Android channels `messages` /
    `announcements` / `activity` created before the Android 13 prompt, Expo push token -> server, token
    rotation, foreground handler that hides banners for the chat on screen, tap routing, badge) and
    `context/PushContext.tsx` (registers on launch when allowed, token listener, refreshes Activity on
    receipt, routes taps incl. the one that launched the app, badge = unread Activity). Permission is
    **never asked on first launch**: an explainer card on the Activity tab ("Turn on" / "Not now") and
    Settings -> Notifications ask for it. Sign-out removes the device token first.
  - `app/notification-settings.tsx`: permission card (on / turn on / open phone settings when blocked /
    unavailable on web), six per-category switches saved server-side (messages, announcements,
    connections, likes, teams, post reminders), "Send a test notification".
  - Server: `services/push.service.ts` derives every push from the realtime events the services already
    publish (`onPublish` hook in `realtime/hub.ts`): `notification.created` (by type -> category),
    `message.created` ("Sent you a message" - **never the text**), `request.created`. Respects preferences,
    batches 100 per call, deletes tokens Expo reports as `DeviceNotRegistered`. Logout-all removes all tokens.
- **Retention sweeper** (`services/retention.service.ts`, hourly): OTP codes deleted after 24 h, session
  rows 30 days after expiry - so the retention the Privacy Policy states is real.
- **Settings** rewritten around real data: the two fake notification toggles (local state, never saved) and
  the dead "Campus Domain Verification" row are gone; sections Notifications, Legal & Privacy, Account
  (Delete my account); sign-out now works on web too (`confirmAction`).
- **About** no longer claims peer moderation, RLS-guarded discussions or `.edu` domains; shows the operator name and links to the legal notice. Activity's "push not built" notice updated.
- `LEGAL_AUDIT.md` (repo root): data vs. disclosure, SDKs, permissions, consent gaps, deletion compliance,
  Play Data safety and Apple App Privacy answers, placeholders, risks ranked High / Medium / Low.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Where consent is recorded | At OTP verify (the first moment the user is identified), from the sign-in checkbox; never fails the sign-in (a stale version just leaves `required` on) | The code is already spent by then; the gate catches anything not recorded |
| Version source of truth | `Backend/src/config/legal.ts`; the app's `content/legal/entity.ts` must match; the server refuses any other version (409) | An old build can never record consent to text it did not show; the consent screen tells an outdated app to update |
| Re-authentication | Emailed one-time code with its own purpose; only the newest REAUTH code counts; sign-in codes untouched | The app has no passwords; the inbox is the identity |
| One open request | `pendingKey` = userId while PENDING (UNIQUE) + CHECK tying it to status; service also refuses while APPROVED | Same Prisma-expressible pattern as `pairKey`; holds under races (tested) |
| Deletion record after erasure | `deletion_requests.userId` is SET NULL with an email snapshot | Evidence that the request was honoured outlives the account |
| What `complete` does | Deactivate + revoke sessions + remove push tokens; **no** data erasure | Brief: no hard deletes; erasure is an operator step (`LEGAL_AUDIT.md` R3) |
| Push transport | Expo push service, Expo push tokens | Project is Expo/CNG; no Firebase SDK in the app; FCM / APNs credentials live in EAS |
| Where pushes come from | Realtime events via `onPublish` | One integration point; a push can only describe a committed write |
| Push content | Titles like "New message request", "Dr. X: <announcement title>"; never message text, emails or confession authors | Push text passes through Expo / Google / Apple and sits on lock screens |
| Preferences | `notification_preferences` row, no row = all on; checked server-side before sending | Respected on every device; Activity unaffected |
| Badge | Unread Activity count, set by the app | Exact without per-recipient server counts |

#### Database - migration `20261013000000_legal_privacy_push`

Enums `DeletionRequestStatus`, `ConsentSource`, `PushPlatform`; `OtpPurpose` + `REAUTH`. Tables
`user_consents` (append-only trigger, versions CHECK), `deletion_requests` (pending-key, reason <= 500,
notes <= 1000, cancelled / processed CHECKs, FKs SET NULL), `push_tokens` (token UNIQUE + length CHECK),
`notification_preferences`. RLS enabled + forced on all four, grants revoked; `prisma/rls.sql` updated.
Dry-run with its rollback in `BEGIN ... ROLLBACK`, applied `--whole`, recorded, drift empty.
**Rollback:** `node scripts/apply-sql.cjs prisma/migrations/20261013000000_legal_privacy_push/rollback.sql --whole`
(export `deletion_requests` first), delete its `_prisma_migrations` row, revert `schema.prisma`,
`npm run prisma:generate`.

#### API

| Endpoint | Contract |
|---|---|
| `POST /auth/otp/verify`, `POST /auth/google` | + optional `consent { termsVersion, privacyVersion, ageConfirmed }` |
| `GET /auth/me` | + `consent { required, current, accepted }` (also on every own-user payload) |
| `GET /auth/config` | + `legal { termsVersion, privacyVersion, minimumAge }` |
| `GET` / `POST /users/me/consent` | Status + history / accept current versions (409 stale, 400 no age) -> `{ user }` |
| `GET /users/me/deletion-request` | Latest request or null |
| `POST /users/me/deletion-request/code` | Email a REAUTH code (409 if a request is open; cooldown) |
| `POST /users/me/deletion-request` `{ code, reason? }` | 201 PENDING; 409 open request; 400 bad code |
| `DELETE /users/me/deletion-request` | Cancel while PENDING (404 otherwise) |
| `PUT` / `DELETE /users/me/push-tokens` | Register `{ token, platform, appVersion?, previousToken?, notificationsEnabled? }` -> `{ success, changed }`, idempotent (phase 18d) / remove `{ token }` (own only) |
| `GET` / `PUT /users/me/notification-preferences` | Six booleans; PUT is partial |
| `POST /users/me/push/test` | Push to the caller's devices (409 `no_device`) |
| `GET /admin/deletion-requests[/:id]`, `POST /admin/deletion-requests/:id/{approve,reject,complete}` | Admin only (404 otherwise) |

New limiters (per user): `pushLimiter`, `pushTestLimiter`, `deletionRequestLimiter`, `consentLimiter`.

#### Files

- Backend new: `prisma/migrations/20261013000000_legal_privacy_push/{migration,rollback}.sql`,
  `src/config/legal.ts`, `src/services/{consent,deletion,push,retention}.service.ts`,
  `src/routes/{privacy,admin}.routes.ts`, `src/schemas/privacy.schema.ts`,
  `scripts/privacy-smoke-test.ts` (`npm run smoke:privacy`), generated models.
- Backend changed: `schema.prisma`, `rls.sql`, `src/index.ts` (+3 lines), `config/env.ts`,
  `realtime/hub.ts` (`onPublish`), `lib/serializers.ts` (`consent`), `services/auth.service.ts`,
  `services/profile.service.ts` (include consent), `schemas/{auth,profile}.schema.ts` (18+),
  `routes/{auth,index}.routes.ts`, `middleware/rateLimit.ts`, `services/email/*` (generic `sendEmail`,
  REAUTH wording, deletion email), `scripts/clean-test-data.cjs` (deletion requests),
  the four self-hosting suites (start-up probe also matches the new "Server started" log line),
  `package.json`, `.env.example`.
- Mobile new: `content/legal/{types,entity,dataInventory,privacyPolicy,terms,dataCollection,legalNotice,openSourceLicenses,index}.ts`,
  `components/{LegalDocumentScreen,ConsentCheckbox}.tsx`, `app/legal/[doc].tsx`, `app/consent.tsx`,
  `app/delete-account.tsx`, `app/notification-settings.tsx`, `lib/push.ts`, `context/PushContext.tsx`,
  `scripts/generate-licenses.js`, `assets/images/notification-icon.png` (96 px white glyph).
- Mobile changed: `app/_layout.tsx` (consent gate, legal routes, `PushProvider`), `app/settings.tsx`,
  `app/about.tsx`, `app/(auth)/{sign-in,verify}.tsx`, `app/(tabs)/notifications.tsx` (explainer card),
  `app/chat/[id].tsx` (active chat), `components/GoogleSignInButton.tsx`, `context/AuthContext.tsx`,
  `hooks/useNotifications.ts`, `lib/{api,queryClient,profileValidation}.ts`, `types/index.ts`,
  `app.json` (notifications plugin, `POST_NOTIFICATIONS`, blocked `SYSTEM_ALERT_WINDOW` / biometric /
  camera / mic, photo-library purpose string), `package.json` (`expo-notifications`).
- Root: `LEGAL_AUDIT.md`.

#### Verification actually performed

- `npm run smoke:privacy`: **67/67** (own API on :4600 + a local stand-in for Expo's push API on :4699) -
  consent recorded / not recorded / not duplicated / stale 409 / no-age 400 / append-only by raw SQL; 17-year
  DOB refused, 18 accepted; deletion: code to own email, REAUTH code refused by sign-in, wrong code, 201,
  duplicate 409, no new code while open, raw-SQL second pending and pending-without-key refused, invisible
  to others, acknowledgement email dispatched, cancel / cancel twice 404, nothing hard-deleted, 3 racing
  submissions -> 1; admin: non-admin 404, list, reject needs a note, complete-from-pending 409, 3 racing
  approvals -> 1, cannot cancel once approved, complete deactivates + revokes + removes tokens, /auth/me 403,
  row kept, double complete 409; push: token validation, defaults, test push with / without device, like ->
  push to the post, likes off -> none, message request -> push without the message text, token moves between
  accounts, others cannot remove it, sign-out removes it, DeviceNotRegistered deletes it, logout-all clears all.
- Regression, all green: `smoke` **37/37**, `smoke:chat` **102/102**, `smoke:admin-chat` **29/29**
  (against :4500), `smoke:features` **171/171**, `smoke:sections` **112/112**, `smoke:connections` **153/153**, `smoke:profile` **50/50** (own instances, `DB_POOL_MAX=2`), `smoke:privacy` **67/67** again; `npm run db:clean-test` afterwards (real data unchanged: 10 users, 11 posts).
- `tsc --noEmit` clean in both projects; `npx expo export --platform android` bundles (7.6 MB Hermes);
  `expo config --type prebuild` resolves the new plugin and permissions.
- Web build (390x844, light + dark) against :4500 with a throwaway account: sign-in refuses to send a code
  without the box (error shown), the box toggles; Terms opens **signed out** from the checkbox link; contents
  list, collapse (`aria-expanded`), placeholder highlight; sign-up records a `SIGNUP` consent and goes to
  registration; with the consent row removed the app lands on the consent gate, which opens the Data screen,
  refuses an unticked accept and then accepts -> Home; Settings shows Notifications "Unavailable" (web), the
  four documents and Delete my account; Notifications screen: web notice, 6 switches, Likes off persisted
  across reload; deletion: 4 steps, dev code, reason chip, submit -> "Deletion requested" + server PENDING,
  cancel -> CANCELLED; Data screen in dark mode (25 data items); Legal Notice open-source section collapsed
  by default and expands. Found and fixed: duplicate switch roles in the preference rows; `aria-checked` /
  `aria-expanded` missing on web.
- **Not verified:** anything push-related on a device (needs the rebuild and FCM / APNs credentials); the
  table-of-contents jump scroll (the hidden pane runs no `requestAnimationFrame` / `ResizeObserver`, so
  RN-web's `onLayout` never fires there - confirmed with a probe); iOS entirely.

#### Manual setup required (owner)

1. **Expo / EAS project** `@sanskar0810/UniConnect` (projectId already in `app.json`).
2. **Android (FCM) [IN PROGRESS / CONFIGURED]:** Firebase console project `uniconnect-12df4` created with package
   `com.sanskar0810.uniconnect`. `google-services.json` placed in `SRM_SocialNetwork/` and configured under
   `expo.android.googleServicesFile` in `app.json`. `*FCM*.json` and `*service_account*.json` added to `.gitignore`
   (root and mobile) so `FCM V1 key.json` is never committed. `expo prebuild -p android` verified (`android/app/google-services.json`
   generated and gradle plugin applied). Next: upload `FCM V1 key.json` to EAS via `npx eas credentials`
   (Android -> Google Service Account -> FCM V1).
3. **iOS (APNs):** Apple Developer account -> create an APNs key (.p8) -> `eas credentials` (iOS -> Push
   Notifications) or let `eas build` create it. `GoogleService-Info.plist` is not needed. Set an
   `ios.bundleIdentifier` in `app.json` before the first iOS build.
4. **Expo push security (recommended):** EAS dashboard -> project -> Push -> enable enhanced security, then set
   `EXPO_ACCESS_TOKEN` on Railway (secret; never commit).
5. **Rebuild:** `subst W: <repo>\SRM_SocialNetwork`, `cd W:\`, `npx expo prebuild -p android`, `npx expo run:android`
   (or `npx eas build -p android --profile preview`). Push does **not** work in Expo Go (Android, SDK 53+),
   on the web, or on an iOS simulator without APNs; use a dev/release build on a real phone.
6. **Test push:** sign in on the phone, allow notifications from Activity -> Turn on, then Settings ->
   Notifications -> Send a test notification (or `POST /users/me/push/test` with the account's token).
7. **Legal:** fill `content/legal/entity.ts`, lawyer review, host Privacy / Terms / deletion page, fill the
   Play Data safety form and Apple App Privacy (answers in `LEGAL_AUDIT.md` section 6).

#### Known issues / follow-ups

- Erasure after `complete` is manual (no script yet) - `LEGAL_AUDIT.md` R3.
- A session that expires on its own cannot unregister its push token (M3).
- Every like sends a push (category can be switched off).
- No report / block (Apple 1.2, IT Rules) - R5. No self-serve data export - M2.
- `SRM_SocialNetwork/LICENSE` is Expo's template licence - R6.
- Pre-existing, seen while testing: the Home tab (router anchor) stays mounted behind the signed-out screens on
  web and polls `/posts` and `/notifications/unread-count` with no session (harmless 401s).

#### Commit

Not committed. Suggested split: (1) migration + backend + suites, (2) mobile (incl. `app.json`,
`package.json`, lock file), (3) `LEGAL_AUDIT.md` + `Progress.md`. Leave out the files that were already
modified before this phase (`Backend/src/db/prisma.ts`, `Backend/src/lib/cloudinary.ts`, most of
`Backend/src/index.ts`, `Working.pdf`, the log-book `.docx` files) unless you mean to commit them too.

---

### Phase 18 - Notifications for everything (13 October 2026)

On top of phase 17, same day. Backend, database, mobile; no new native module.

#### What notifies now

| Event | Activity row (type) | Push | Category |
|---|---|---|---|
| Someone comments on your post | `POST_COMMENTED` (one row per post, latest commenter) | "X commented on ..." | Comments |
| Someone comments after you on a post | `DISCUSSION_REPLY` (to earlier commenters, newest 100) | "X also commented ..." | Comments |
| Up-rank on your post | `POST_UPRANKED` | yes | Likes & reactions |
| Vote on your poll / answer to your quiz | `POLL_VOTED` | "voted on" / "answered" | Likes & reactions |
| "I'm in" on your meetup | `MEETUP_JOINED` | yes | Teams, hackathons & meetups |
| Your join request declined | `JOIN_DECLINED` | yes | Teams, hackathons & meetups |
| An accepted member leaves your team | `TEAM_MEMBER_LEFT` | yes | Teams, hackathons & meetups |
| An admin removes your post | `POST_REMOVED` (no actor) | yes | Post updates |
| Your message request accepted | - (Chats shows it) | opens the new chat | Messages |
| Someone puts you in a group | - (Chats shows it) | opens the group | Messages |
| Already covered before | announcements, join requests / acceptances, team full, connections, likes, post expiry, messages, message requests | | |

Deliberately still silent: rejected connection / message requests (the neutral "unavailable" rule from phase 16),
your own actions, deleted messages / chats, and mentions (not built).

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Row model | Same `(recipient, type, post)` unique key as likes: a repeat refreshes the row (new actor, unread, to the top) | No flood of rows on a busy post; an existing, proven pattern |
| Confessions | `actorId` is always NULL on confession rows (both "X commented on your confession" and "the author replied"), and pushes say "Someone" | A row must never unmask a commenter or the author; checked in the database by the suite |
| Who gets discussion replies | Everyone who commented before, except the new commenter and the post author (who gets `POST_COMMENTED`), active accounts, newest 100 | Bounded fan-out, one set-based `INSERT ... SELECT ... ON CONFLICT ... RETURNING` |
| Old installed builds | New `scope=everything`; `scope=all` is now an explicit list of the connections-era types | Builds from 6 Oct 2026 send `scope=all` and would word an unknown kind as "posted an announcement" |
| "Added to a group" | New realtime event `conversation.added` sent only to the new members; old clients ignore unknown events | `conversation.updated` goes to everyone in the group and cannot tell who is new |
| Admin named? | No - `POST_REMOVED` has no actor | Removal is a platform action, not a person's |

#### Changes

- Migration `20261013120000_notify_everything` (8 enum values, `notification_preferences.comments`; dry-run free -
  additive; applied `--whole`, recorded, drift empty; `rollback.sql` in the folder). `DATABASE.md` updated.
- Backend: `post.service.ts` (`notifyAuthor`, `notifyDiscussion`; comments, upranks, votes, answers, meetup joins,
  declines, members leaving, admin removal), `push.service.ts` (wording for every type, `comments` category,
  accepted requests, new groups), `notification.service.ts` + `routes/notification.routes.ts` (`everything` scope),
  `realtime/hub.ts` + `chat.service.ts` (`conversation.added`), `schemas/privacy.schema.ts`,
  `scripts/privacy-smoke-test.ts` (+28 checks).
- Mobile: `types/index.ts`, `lib/api.ts` (`scope=everything`), `app/(tabs)/notifications.tsx` (icon, wording and
  "Someone" for each new kind; Activity footer no longer says comment notifications are missing),
  `app/notification-settings.tsx` (7 categories, clearer labels), `content/legal/dataInventory.ts` and
  `privacyPolicy.ts` (notification categories listed).

#### Verification actually performed

- `npm run smoke:privacy` **95/95** (67 + 28 new): author + earlier commenters notified, one refreshed row per post,
  no self-notification, author's own comment reaches the others, `scope=all` / `legacy` / unread counts hide the new
  kinds, comments switched off -> no push, upranks, poll vote, quiz answer (quiz wording), meetup join (idempotent),
  declined request (+ push), member leaving, confession rows and pushes name nobody (also no `actorId` in the
  database), admin removal row without actor, accepted message request push opens the chat, group creation pushes
  the new members.
- Regression: `smoke` 37/37, `smoke:chat` 102/102, `smoke:admin-chat` 29/29, `smoke:features` 171/171,
  `smoke:sections` 112/112, `smoke:connections` 153/153, `smoke:profile` 50/50; `db:clean-test` afterwards (10 users,
  11 posts - unchanged).
- `tsc --noEmit` clean in both projects.
- **Not verified:** the new Activity rows and settings screen were not opened in the web build this time; push
  delivery on a device (as phase 17).

#### Documentation

`Working.pdf` gained **Addendum A** (pages 35-41, 13 October 2026; cover revision lines updated): what changed since
9 October, legal / consent / 18+, account deletion, how push notifications work end to end (pipeline, app states),
exactly what each notification and the lock screen show, data model / API / security additions, status. The
original ReportLab build script was not in the repository, so pages 1-34 were left as they were and the addendum
was generated separately in the same style and appended. The project log book has rows 13-19.

#### Deploy note

Railway must run `npx prisma migrate deploy` (now two migrations: `20261013000000_legal_privacy_push` and
`20261013120000_notify_everything`) before the new app build ships.

---

### Phase 18b - App identity renamed to UniConnect (13 October 2026)

Owner's decision: every app identifier now says UniConnect; the **folder** `SRM_SocialNetwork/` keeps its name
(paths in this file are unchanged).

| Identifier | Before | Now |
|---|---|---|
| Android package / applicationId / namespace | `com.sanskar0810.SRM_SocialNetwork` | `com.sanskar0810.uniconnect` |
| iOS bundle identifier | (not set) | `com.sanskar0810.uniconnect` |
| Deep-link scheme | `srmsocialnetwork://` | `uniconnect://` |
| npm package name (`package.json`, lock file) | `srm_socialnetwork` | `uniconnect` |
| Native project name (`android/settings.gradle`) | `SRM_SocialNetwork` | `UniConnect` |
| Display name, EAS slug / projectId | `UniConnect`, unchanged | unchanged |

`android/` was regenerated with `npx expo prebuild -p android --clean` (it held only template defaults and the debug
keystore); the result was checked: new applicationId, `uniconnect` scheme, notification permission and icon,
blocked permissions, `edgeToEdgeEnabled=true`.

Consequences: on a phone the renamed build is a **different app** - uninstall the old `SRM_SocialNetwork` build (its
sign-in does not carry over). EAS creates a new Android keystore for the new package on the next build (nothing was
on the Play Store). Register **`com.sanskar0810.uniconnect`** in Firebase (`google-services.json`) and, if Google
sign-in is enabled later, in the Google Cloud OAuth client and with the `uniconnect` redirect scheme.

### Phase 18c - Fix 429 on push-tokens, single master notification toggle (13 October 2026)

On top of phase 18b, same day. Backend and mobile only; no schema change, no migration.

**Root cause of `429 Too many notification setting changes` on `PUT /push-tokens`:**
`pushLimiter` (120/hr) was shared between device token registration (`/push-tokens`) and
preference saves (`/notification-preferences`). Token registration happens on every app
foreground (`AppState` active → `registerForPush()`). With enough foreground/background
cycles in an hour, those calls alone exhausted the shared bucket before the user could
save any preferences.

**Changes:**

- Backend `src/middleware/rateLimit.ts`: split `pushLimiter` into two named limiters:
  - `pushTokenLimiter` (20/hr) — guards `PUT` and `DELETE /push-tokens`. An app launch
    registers exactly once; 20 covers token rotation and any reasonable number of
    sign-in/sign-out cycles in an hour.
  - `preferencesLimiter` (30/hr) — guards `PUT /notification-preferences`. With the
    single-toggle model below, at most one call is made per preference change.
- Backend `src/routes/privacy.routes.ts`: `pushLimiter` references replaced with the
  two new specific limiters.
- Mobile `app/notification-settings.tsx`: replaced 7 per-category switches with a single
  **master on/off toggle**. One `PUT /notification-preferences` with all 7 keys is sent
  on each flip (instead of one call per individual switch, which could produce 7 sequential
  requests in one screen visit). The preference-change API call count drops from up to 7
  to exactly 1. The description updates live to show what is covered.

`tsc --noEmit` clean in both projects. Committed and pushed to `main` (`2bd4cf7`).

### Phase 18d - Push-token request loop, crash hardening, one master switch (14 October 2026)

On top of phase 18c. Backend and mobile; **no schema change, no migration**. The mobile half needs a **new
release build** to reach phones (the loop lives in the installed app).

#### Root cause of the excess calls (client) - an infinite loop

`PushContext` subscribed `Notifications.addPushTokenListener(() => registerForPush())`, and `registerForPush()`
called `getExpoPushTokenAsync()`, which fetches the device (FCM / APNs) token. In expo-notifications 57 fetching
the token **also emits the "new token" event** (`PushTokenModule.kt`: `promise.resolve(token); onNewToken(token)`;
iOS `didRegister` does the same - the library's own docs warn about this loop). So every registration fired the
listener, which registered again: one `PUT /users/me/push-tokens` per network round trip, forever, from every
signed-in phone with permission. It only appeared in the **release build** because that is the first build where
FCM works (`google-services.json`); before, the token fetch failed, so the event never fired. Errors were
swallowed (`catch { return false }`) and the listener fired regardless of the HTTP result, so 429s did not stop
it. Phase 18c's limiter split and single toggle could not help: the toggle was never the source, it only changed
which limiter message the loop ran into ("notification setting changes" -> "device token requests").

#### Why the server went down

The 429s themselves are harmless. What the flood did: every looping request first ran `requireAuth` - a user
read with two joins - and on `/users/me/*` it ran **twice** (the profile router and the privacy router each had
`requireAuth`), all before the limiter answered. With `DB_POOL_MAX=5` on the Supabase pooler, a few looping
phones keep the pool saturated; other requests and `/health` queue for up to 15 s (`connectionTimeoutMillis`),
plus two log lines per request (morgan + the 429 warning). Railway's logs / metrics were not available here, so
**which** symptom Railway acted on (failed health check, memory, restart) is not confirmed - check the
deployment's restart reason and metrics around the incident. There is **no firebase-admin** in this project
(pushes go through Expo's push service, `services/push.service.ts`), so service-account / private-key newline
problems cannot apply. Route handlers are async on Express 5 (rejections reach the error handler) and the push
dispatcher already catches everything; no unhandled rejection was found in the push path.

Also found: `TRUST_PROXY` defaulted to `false`. Unless it was set on Railway, `req.ip` was Railway's proxy, so the
IP-keyed `globalLimiter` (300/min) was **one bucket for every user** - one looping phone could get everyone
`429 Too many requests`.

#### Changes

Backend:
- `routes/index.ts`: `pushTokenLimiter` mounted on `/users/me/push-tokens` **ahead of every `requireAuth`**, so a
  flood is refused without a database read. `middleware/auth.ts`: `requireAuth` skips when the request already
  has `currentUser` (one user read per request on `/users/me/*`, was two).
- `middleware/rateLimit.ts`: `userKey` = user id from `req.currentUser` or, before auth, from the bearer JWT
  (signature checked, no DB); IP only for anonymous callers. `globalLimiter` is now keyed the same way. Limits
  unchanged (push tokens 20/hr - a real user makes about 1 per sign-in). `Retry-After` was already sent on 429s.
- `config/env.ts`: `TRUST_PROXY` unset -> on when `RAILWAY_ENVIRONMENT` exists (Railway sets it), else off;
  explicit `true` / `false` still wins. `trust proxy` = 1 hop.
- `services/push.service.ts` `registerPushToken`: idempotent - reads first; same token + same account + same
  platform / version and `lastSeenAt` < 24 h -> **no write**, returns `{ changed: false }`. New optional
  `previousToken` (deleted in the same call, own tokens only: one row per device after a rotation) and
  `notificationsEnabled` (sets all 7 categories, so master switch + registration is one request).
  `DeviceNotRegistered` tokens are still deleted on send (Expo's equivalent of firebase-admin's
  `registration-token-not-registered`).
- `index.ts`: `unhandledRejection` -> logged, process keeps serving; `uncaughtException` -> logged with stack,
  exit 1 so Railway restarts it visibly. `db/prisma.ts`: pool `onPoolError` now logged (was silent).
- `schemas/privacy.schema.ts` (`previousToken`, `notificationsEnabled`), `routes/privacy.routes.ts`,
  `.env.example` (TRUST_PROXY note), `scripts/privacy-smoke-test.ts` (+11 checks).

Mobile:
- `lib/push.ts`: `registerForPush` replaced by `syncPushRegistration(userId, options)`:
  - the last accepted registration `{ userId, token, deviceToken, at }` is stored (`pushRegistration`); when the
    device token and account are unchanged -> **zero requests** (re-confirmed at most once a week so a token the
    server dropped - logout-all elsewhere, admin action - comes back);
  - the device token is fetched once and remembered **before** anything else, and `getExpoPushTokenAsync` is given
    it (`devicePushToken`) so it does not fetch / emit again; `onPushTokenChange` passes on only a token different
    from the newest one seen -> the loop cannot recur;
  - single-flight (a second caller shares the in-flight promise; master-switch calls queue behind it);
  - no retries; a 429 blocks registration for `Retry-After` (default 1 h); errors never reach the UI from here;
  - token rotation sends `previousToken`; `unregisterPush` (sign-out) is single-flight, clears the cache first,
    one `DELETE`. The legacy `pushToken` key is still read for sign-out.
- `lib/api.ts`: `ApiError.retryAfterSeconds` (from `Retry-After`); `registerPushToken` takes the new fields.
- `context/PushContext.tsx`: registers on sign-in / launch / account switch only (no-op when cached);
  foregrounding sends nothing unless permission was just granted in system settings. **Permission is asked once
  right after sign-in** (when ready and never asked on this device): a short explainer alert -> system dialog
  (`POST_NOTIFICATIONS` on Android 13+, channels created first; iOS prompt). Any answer is remembered (same flag as
  the Activity explainer) and never re-asked; the Activity card stays as a fallback. New `requestPermission`,
  `syncDevice(notificationsEnabled?)`.
- `app/notification-settings.tsx`: one master switch, shown **on** only when preferences are on **and** the OS
  permission is granted. Each flip is at most one request: on -> (system dialog if never asked) then
  `PUT /push-tokens` with `notificationsEnabled: true` (no request if only the permission was missing and the phone
  is already registered); on while blocked -> opens system settings, no request; off (or web) ->
  `PUT /notification-preferences` all false. Optimistic, reverts with "Not saved" on failure, ignored while one is
  in flight (rapid taps cannot queue). The sender already skips users whose categories are off.
- `app/(tabs)/notifications.tsx`: explainer copy (no per-category choice any more).

Decisions (ambiguities resolved): the preference stays **per account** (`notification_preferences`, all the
user's phones) rather than per device - the existing model, and what the screen already says. Turning the switch
off does **not** unregister the token (the server stops sending; on again is still one request). The limiter is
keyed per user, not per device (no device id is sent; one user's phones share 20/hr, about 10x normal use).

#### Verification actually performed

- `npm run smoke:privacy` **106/106** (95 + 11 new): unchanged registration -> `changed: false` and `lastSeenAt`
  untouched (no write); new token -> `changed: true`; rotation with `previousToken` leaves one row;
  `previousToken` cannot delete another account's token; `notificationsEnabled` false / true sets all 7
  categories; 21 rapid registrations -> 20 x 200 then 429 with `Retry-After`; another account from the **same IP**
  unaffected (per-user keying); anonymous -> 401; the limited account's other endpoints still work; no internal
  errors / unhandled rejections in the API log.
- Regression: `smoke` 37/37, `smoke:chat` 102/102, `smoke:admin-chat` 29/29 (against an instance on :4500),
  `smoke:features` 171/171, `smoke:sections` 112/112, `smoke:profile` 75/75. `smoke:connections` 151/153 - the 2
  failures are the cooldown-expiry checks: the suite sets `cooldownUntil = now() - 1s` with the **database** clock
  and this PC's clock was more than 1 s behind Supabase's (the 409's `retryAfter` shows it);
  `connection.service.ts` is untouched by this phase. Rerun after a clock sync. `db:clean-test` afterwards
  (10 users, 11 posts - unchanged).
- `TRUST_PROXY` resolution: Railway + unset -> true; Railway + "false" -> false; local unset -> false.
- `tsc --noEmit` clean in both projects.
- Release config checked: `POST_NOTIFICATIONS` + FCM metadata in `AndroidManifest.xml`, `google-services.json`
  package `com.sanskar0810.uniconnect` matches, gms plugin applied, `expo-notifications` plugin, channels created
  before the permission request, nothing debug-only in the push path.
- **Not verified (needs a phone + release build):** one `PUT` after fresh install + sign-in and none on reopen /
  foreground / Settings; token rotation; the sign-in prompt; end-to-end delivery. See owner steps.

#### Owner steps

1. **Deploy the backend** (push `main`; Railway redeploys). Railway variables: leave `TRUST_PROXY` **unset** (or
   `true`); keep `NODE_ENV=production`. No migration.
2. **Ship a new app build** (`npx eas build -p android --profile preview`, or production) and install it on every
   test phone - **old builds keep looping until replaced**. The server now turns them away cheaply (429 before any
   database read), so they can no longer take the API down.
3. Test on a phone with the Railway logs open: fresh install -> sign in -> prompt once -> exactly one
   `PUT /api/v1/users/me/push-tokens`; reopen / background / Settings -> none; switch off / on -> one request each;
   Send a test notification arrives; sign out -> one `DELETE`; sign in as another account -> one `PUT`.
4. FCM V1 key uploaded to EAS (`npx eas credentials`, phase 17 step 2) if not done yet - without it Expo accepts
   the push but delivery to Android fails.
5. Check the Railway deployment's restart reason / memory graph for 13-14 Oct to confirm which symptom took it
   down (pool saturation, memory or health check); the fixes cover all three paths.

### Phase 18e - Permission on app open, welcome notification, test button removed (15 October 2026)

On top of phase 18d. **Mobile only; no backend change, no schema change, no migration.** Needs a **native
rebuild** (`npx expo prebuild` + `run:android` / `run:ios`, or an EAS build): a new config plugin and two native
packages were added, so neither a dev client built earlier nor an OTA update carries it. Uncommitted.

#### Changes

- **"Send a test notification" removed** (`app/notification-settings.tsx`: the button, its mutation and the
  `Send` icon; `lib/api.ts`: `sendTestPush`). The server endpoint `POST /users/me/push/test` and its
  `testPushLimiter` are **kept** (unused by the app; remove later if wanted). `lib/push.ts`: the `test` push kind
  replaced by `welcome`.
- **Permission asked when the app opens** (`context/PushContext.tsx`). On launch, signed in or not, if the
  permission was never asked on this device the **system dialog** is shown straight away (Android: channels are
  created first, so Android 13+ can show `POST_NOTIFICATIONS`; iOS: the standard prompt). It replaces phase 18d's
  explainer alert after sign-in. After a refusal it is not asked again from launch; the Activity explainer card
  (only while still `undetermined`) and Settings -> Notifications remain the ways back in.
- **Registration simplified** (same file): one effect registers whenever a user is ready **and** permission is
  `granted` - sign-in, account switch, or permission just granted (dialog or system settings). Still zero requests
  when nothing changed (`syncPushRegistration`'s cache, phase 18d). Foregrounding only re-reads the permission.
> **Superseded by phase 27 (18 October 2026):** the welcome notification no longer carries an image, and
> the Android config plugin below was deleted. The permission prompt described here is now the *only* one.

- **Welcome notification** (`lib/push.ts` `showWelcomeNotification()`, called from `AuthContext`'s
  `adoptSession`, i.e. after OTP sign-in / sign-up and Google sign-in). A **local** notification - no server call:
  title "Welcome to UniConnect", a short body, `data.kind = 'welcome'` (tap just opens the app), Android channel
  `activity`. Shown only when permission is granted; never throws. Not shown on a session restored at launch.
- **The image**: `SRM_SocialNetwork/assets/images/welcome-notification.png` - currently a **placeholder**
  (brand-gradient square, "Welcome to campus"); **replace the file with the final image, same name, PNG**, then
  rebuild. Square, about 256-512 px, works on both platforms.
  - iOS: a notification attachment (thumbnail, large when expanded). The bundled asset is copied to the cache
    first (`expo-asset` + `expo-file-system` `File.copySync`) because iOS moves attachment files.
  - Android: expo-notifications 57 shows an image on **local** notifications only as the **large icon** (the
    thumbnail on the right), read from the `expo.modules.notifications.large_notification_icon` manifest
    meta-data, which its own config plugin cannot set yet. New config plugin
    `SRM_SocialNetwork/plugins/withNotificationLargeIcon.js` copies the image to
    `res/drawable/notification_large_icon.png` and adds that meta-data (registered in `app.json` after
    `expo-notifications`). It applies to every local notification (only the welcome one exists); server pushes
    are unaffected. A big-picture (expanded banner) image is not possible for local notifications with this
    library.
- Dependencies: `expo-asset` and `expo-file-system` added as direct dependencies (`npx expo install`; they were
  already in the tree through `expo`; `expo install` also added the `expo-asset` plugin to `app.json`).
  Running `npx expo lint` for the first time scaffolded `eslint.config.js`, the `eslint` and
  `eslint-config-expo` devDependencies and a `lint` script - kept for now (owner to decide; the project had no
  linter before).
  `content/legal/openSourceLicenses.ts` regenerated.

#### Verification actually performed

- `npx tsc --noEmit` clean (mobile). `npx expo lint` clean on the changed files (2 existing errors remain in
  `context/ScrollContext.tsx`, not touched).
- `npx expo config --type introspect` shows the `large_notification_icon` meta-data in the Android manifest.
- Confirmed in the expo-notifications 57 sources: local `NotificationContent.containsImage()` -> the manifest
  large icon; iOS `attachments` take a local file URL.
- **Not verified (needs a rebuild + phone):** the launch dialog on a fresh install; the welcome notification and
  its image on Android and iOS, foreground and background; registration after granting.

#### Owner steps

1. ~~Replace `assets/images/welcome-notification.png` with the final image.~~ Dropped in phase 27: the
   notification is text only and that file no longer exists.
2. Rebuild (`npx expo prebuild --clean` then `npx expo run:android`, or `npx eas build -p android --profile
   preview`) and install. Fresh install -> dialog on open -> sign in -> "Welcome to UniConnect" (no image) ->
   exactly one `PUT /users/me/push-tokens`.

### Phase 18f - Activity kept 7 days, one splash, shorter legal texts, less guiding text (15 October 2026)

On top of phase 18e. Backend and mobile; **no schema change, no migration**. The splash change needs a **native
rebuild** (`npx expo prebuild --clean`): `android/` and `ios/` are generated from `app.json`. Uncommitted.

- **Activity notifications expire after 7 days.** Backend `services/notification.service.ts`:
  `NOTIFICATION_RETENTION_DAYS = 7`, `notificationCutoff()`; `visibleRows` adds `createdAt >= cutoff`, so the
  list and the unread count hide older rows at once. `services/retention.service.ts`: the hourly retention
  sweeper also deletes `notifications` older than 7 days (logged with the other counts). Mobile
  `hooks/useNotifications.ts` filters rows older than 7 days against the last fetch time, so a list kept open
  or cached drops them too. Push notifications already delivered to the phone are unaffected.
- **One splash screen.** There were two: the native splash (static logo, `expo-splash-screen` in `app.json`)
  and then `components/AnimatedSplash.tsx`. The native splash image is now
  `assets/images/splash-blank.png` (transparent), so it shows only the background colour; the animated splash
  fades and scales the logo in before the existing lift / wordmark / halo animation. `splash-icon.png` is still
  used by the animated splash.
- **Legal & Privacy texts condensed** (`content/legal/*`): Privacy Policy 16 -> 10 sections, Terms 16 -> 11,
  Legal Notice 11 -> 6, Data We Collect: each item is now "Used for / Shared with / Kept for"
  (`DataItem.category`, `why`, `storage`, `requirementNote` removed from the type). Same facts, shorter; one
  factual update - Activity notifications are kept 7 days. `LEGAL_LAST_UPDATED` -> 2026-10-15. **Versions left at
  1.0** (no material change), so nobody is asked to accept again; bump both `content/legal/entity.ts` and
  `Backend/src/config/legal.ts` if the owner treats this as material. `components/LegalDocumentScreen.tsx`: the
  Contents box, Expand / Collapse all and the "Questions about this document?" footer removed; sections still
  collapse.
- **Guiding / debug text removed or shortened**: the `API: <url>` line on Sign in; the "Not built yet" note and
  the subtitle on Activity; the Google button's footnote; Settings' appearance hint; the notification
  settings footer and permission-card copy; message-request and join-request explanations; create-post hints
  (photo framing removed; meetup / team / poll hints cut to one line); the confession notice; empty-state
  subtitles in Chats, Message requests, Join requests and Activity. Validation errors and state messages kept.

Verification: `tsc --noEmit` clean in both projects; `expo lint` on the changed files shows only existing
findings (create-post `Date.now` in render, Reanimated shared-value writes in `AnimatedSplash`). A read-only
run of the new queries against the database: list / unread count work, 5 rows, none older than 7 days.
**Not verified on a device:** the single splash after a rebuild; the screens' new text.

### Phase 19 - Admin-managed content in the app, changeable without a release (16 October 2026)

Mobile only; **no backend change, no schema change, no migration**. Committed to branch
`Admin-Panel-Connection` (`3060d61`), 14 files, +1,220 lines. The content comes from a **second
service**, the admin dashboard in `UniConnect_Admin/`, which has its own database tables
(`admin_*`) and its own public, unauthenticated read API. `Backend/` is untouched and is not
involved in any of this.

The point of the split: an admin can change what the home screen shows - the images, the words,
the links, the schedule, **and whether a surface appears at all** - with no rebuild and no Play
Store update. This phase is the one release that buys that.

- **Four new surfaces.** A swipeable banner strip, a promotion card (headline, text, image,
  button), admin announcements, and a clubs & societies directory. The first three sit above the
  feed; clubs is a new screen (`app/clubs.tsx`) reached from the side drawer.
  Admin announcements carry an "Admin announcement" label because the app already has **faculty**
  announcements, which belong to a person and a department - the two must never be confused.
- **Where each one goes is a dashboard setting, not code.** `GET /public/app-config` returns
  whether each surface is enabled, which half of the home page it appears in (UniLife, UniLearn,
  both or nowhere), the order of the three, how many of each show at once, the carousel speed,
  whether the Clubs drawer entry appears and what it is called, and how often the app re-checks.
- **One request, not five.** `GET /public/app-content?universityId=…` returns the config and all
  four content types under one ETag, served from a five-minute cache. Five separate calls would
  have cost a phone five round trips on a bad connection and given it five chances to paint a
  half-updated screen.
- **`lib/adminConfig.ts`** - the layout rules and the defaults compiled into the app. Deliberately
  free of React Native and Expo imports, so it is pure data and pure functions and can be tested
  on its own.
- **`lib/adminContent.ts`** - resolves the admin host and does the fetching. `EXPO_PUBLIC_ADMIN_URL`
  when set; otherwise, in development only, the Metro host on port 4100, the same trick
  `lib/config.ts` uses for the main API. Unset in a release build means the feature is simply off.
- **`hooks/useAdminContent.ts`** - one React Query query for the lot, with its `staleTime` taken
  from the config the admin controls, so "how often phones check" is itself a dashboard setting.
  It is **outside the feed's loading state**: the feed renders the moment it has posts, whatever
  this is doing.
- **`components/admin/`** - `AdminBlocks.tsx` (carousel, promotion card, announcement card) and
  `AdminFeedHeader.tsx`, which draws the enabled blocks in the dashboard's order for one half of
  the home page. `components/SectionFeed.tsx` renders `<AdminFeedHeader section={section} />` at
  the top of its list header; `components/SideDrawer.tsx` shows the Clubs entry when the dashboard
  enables it. Nothing else in the app changed and **no runtime dependency was added**.

**Three rules keep it from being able to break the home screen**, which matters because this is a
payload from a service the app does not control deciding what a student sees:

1. **The defaults are compiled in** (`DEFAULT_APP_CONFIG`), and the admin server ships the same
   object as its own default. No `EXPO_PUBLIC_ADMIN_URL`, host down, host slow, response nonsense -
   the app falls back to them and the home screen looks exactly as it did in phase 18f. **A failure
   and the feature being switched off are deliberately indistinguishable, and neither is an error
   state.** This is the same project rule as "no mock data": the UI never invents content, and here
   it also never shows an error for content that was only ever optional.
2. **Nothing can block a screen.** 8-second timeout, `fetchAdminContent` never rejects, no gating
   of render.
3. **Nothing from the server is trusted.** `reconcileAppConfig` discards a payload whose `version`
   this build does not understand rather than half-reading an unknown shape; drops surface and
   section names this build has no code for; clamps every number and rejects mistyped ones (0 for
   the carousel survives - it means "swipe only"); refuses a blank Clubs label; and appends any
   surface the server's `order` left out, so a malformed list can never make a block vanish and a
   duplicate can never render it twice. Content rows with no id - or a banner with no image - are
   dropped before they reach a list.

**What still needs a release:** a surface this build has no code for. The config *names* surfaces
and the app draws the ones it knows, so adding a genuinely new kind of block is a new build.
Switching off the three that exist, moving them between halves, reordering them and refilling them
is not.

**Tests - first automated tests in the mobile app.** `npm test` runs 10 tests over
`reconcileAppConfig` and `showsIn` (`lib/__tests__/adminConfig.test.ts`): rubbish and wrong-version
payloads, a surface the server omits, a malformed or duplicated `order`, an unknown surface, an
unknown section name, out-of-range and mistyped numbers, a blank Clubs label, and everything
switched off. They run on Node's own TypeScript support
(`node --experimental-strip-types --test`), so **no test framework was added**. Expo's base
tsconfig sets `customConditions: ["react-native"]`, which is right for app code and stops
`node:test` resolving - so the tests carry their own `lib/__tests__/tsconfig.json` and are excluded
from the app's.

> **Port 4100 is now taken twice.** The admin server defaults to 4100, and
> `Backend/scripts/profile-smoke-test.ts` starts its photo stand-in on `PHOTO_PORT = 4100`. Running
> `npm run smoke:profile` while the admin server is up will fail with `EADDRINUSE`. Stop one, or
> change the admin server's `PORT`.

Verification: `npx tsc --noEmit` clean in the app and in the tests' own config; `npm test` 10/10;
the Expo **web bundle builds clean** (3,768 modules) with the new screens and components in it. End
to end with the admin server, the dashboard and Expo web all running: changed **Banners → Show in**
from "UniLife only" to "UniLife and UniLearn" in the dashboard, then read `/public/app-content`
from the running app's own browser context - `sections` came back `["UNILIFE","UNILEARN"]`
immediately, which proves both the cache invalidation and the cross-origin fetch; pressed **Reset
to defaults** and read it again - back to `["UNILIFE"]`.

**Not verified:** the blocks rendering inside a real feed. Reaching the feed needs a student
sign-in against the API, which was not done, so nobody has yet seen a banner sitting above real
posts on a device or in the web build. Worth ten minutes with a test account before release.
**Not live for anyone:** the admin server still runs on `localhost:4100`, which no phone can reach.
Two one-time steps turn it on - host the admin server publicly over HTTPS, then set
`EXPO_PUBLIC_ADMIN_URL` to that origin and ship one build.

---

### Phase 20 - iOS push notifications: APNs path confirmed, Firebase not used (17 October 2026)

On top of phase 19, branch `Admin-Panel-Connection`. **Mobile config and one mobile file; no backend
change, no schema change, no migration.** Needs an **iOS build** to reach a phone - and that build cannot
be produced on this machine (see "Why there is still no `ios/`").

The question this phase answers: the owner was on Firebase's **"Add Firebase to your Apple app"** screen,
about to register an iOS app and wire `GoogleService-Info.plist` + `@react-native-firebase/messaging`.
**That was the wrong path for this project and it was not taken.**

#### Decision: stay on expo-notifications; Firebase is not used for iOS

| Question | Decision | Why |
|---|---|---|
| iOS push transport | **Expo push service -> APNs directly.** No Firebase iOS app, no `GoogleService-Info.plist`, no `ios.googleServicesFile` | On iOS, FCM is only a relay *to* APNs. Adding it inserts a hop and a second credential for nothing. Phase 17 already recorded this ("`GoogleService-Info.plist` is not needed") |
| `@react-native-firebase/app` + `messaging` | **Not installed** | It hands out **FCM tokens**; everything downstream is built on **Expo push tokens** - `push_tokens`, `push.service.ts` (POSTs to `exp.host/--/api/v2/push/send`), `DeviceNotRegistered` cleanup, `syncPushRegistration`'s cache, 106 `smoke:privacy` assertions. Switching means a `firebase-admin` server rewrite plus redoing Android, or running two push systems |
| Both libraries side by side | **Refused** | `@react-native-firebase/messaging` and `expo-notifications` both claim `UNUserNotificationCenterDelegate` / the APNs callbacks. Two claimants drop or duplicate callbacks. RNFirebase also forces `useFrameworks: "static"`, which changes linkage for every native module in the app |
| `setBackgroundMessageHandler` in `index.js` | **Not applicable** | The entry point is `expo-router/entry`; there is no `index.js` to register a top-level handler in |
| Android | **Unchanged** | Android already goes through FCM, but *via* Expo's service - which is why `google-services.json` is committed and the **FCM V1 service-account key belongs in EAS**, not in the app |
| iOS foreground banner | **No Notifee, no hand-rolled local notification** | See below - `setNotificationHandler` already is the iOS foreground mechanism |

#### The iOS foreground banner was already solved

The usual advice - "iOS shows no banner in the foreground, add Notifee" - is true for a **raw FCM**
integration, where `onMessage` hands you data and no UI. It is **not** true here. `expo-notifications`
implements `userNotificationCenter(_:willPresent:withCompletionHandler:)` and turns the
`setNotificationHandler` result into the presentation options it gives back to iOS. `lib/push.ts` has
returned `shouldShowBanner` / `shouldShowList` / `shouldPlaySound: true` (false only for the chat already
on screen) since phase 17, so foreground banners on iOS already work by construction. **Nothing was
added**; a comment now says so at the handler, because the next reader's instinct will be to bolt on a
second notification library, and that would break the delegate.

#### Changes

- **`app.json`** - the `expo-notifications` plugin gained `"enableBackgroundRemoteNotifications": true`.
  The plugin defaults this to **off**, so `UIBackgroundModes` was empty: iOS would have had no
  `remote-notification` background mode. One line; Android unaffected.
- **`app.config.js` (new)** - the one value that cannot be a constant. `aps-environment` has to match the
  provisioning profile the build is signed with, or the app registers against the wrong APNs environment
  and **every push is silently dropped**. `app.json` stays the source of truth: this file spreads it and
  sets `ios.entitlements['aps-environment']` from `process.env.APS_ENVIRONMENT` - `development` locally,
  `production` on EAS. The `expo-notifications` plugin only fills the entitlement in when it is **not
  already set** (`withNotificationsIOS`), so setting it here wins without fighting the plugin.
- **`eas.json`** - `APS_ENVIRONMENT: "production"` on the `base` profile, so `preview` (internal / ad hoc)
  and `production` (TestFlight / App Store) both get it; all of those are distribution builds. A local
  `expo run:ios` does not read `eas.json` and stays `development`. **A dev-client EAS profile added later
  must set it back to `"development"`.**
- **`lib/push.ts`** - the app's `PushData` union is documented as mirroring the server's and had drifted:
  phase 18e replaced the `test` kind with `welcome`, but the server still sends `{ kind: "test" }` from
  `POST /users/me/push/test` (kept, no longer called by the UI). A test push therefore displayed but its
  tap routed nowhere. `test` is back in the union, in `readData` and in `routeForNotification` (-> Activity).
  This matters because with no Firebase console in the picture, that endpoint and Expo's push tool are the
  two ways to prove delivery on a new device.

#### Reviewed and deliberately left alone

`lib/push.ts` and `context/PushContext.tsx` were read end to end against iOS behaviour. Already correct:
`requestPermissionsAsync()` with no arguments requests `allowAlert` + `allowBadge` + `allowSound` on iOS
(confirmed in the installed source), so `setBadgeCountAsync` has the permission it needs; iOS
**provisional** authorization counts as granted in `toPermission`; `getLastNotificationResponse()` +
`clearLastNotificationResponse()` is the current replacement for `getInitialNotification`, and tap routing
goes through Expo Router; the welcome image is an iOS notification **attachment** copied to the cache first
because iOS moves attachment files; a failing `getDevicePushTokenAsync()` on a simulator is caught and just
means "not registered".

Recommended but **not** done, because each needs a decision or an Apple approval:

- **Time Sensitive notifications** (`interruptionLevel`) for messages, so Focus modes and the Scheduled
  Summary do not hold them. Needs the `com.apple.developer.usernotifications.time-sensitive` entitlement,
  which Apple must enable on the App ID and will ask you to justify.
- **Badge on a background push.** The server sends no `badge`, so on iOS the badge only catches up when the
  app next opens. Exact counts would need a per-recipient unread query on every send - the phase 17
  decision stands.
- **Rich media on server pushes** (an image in a remote notification) would need a Notification Service
  Extension target. Since phase 27 no notification in the app carries an image.

#### Why there is still no `ios/`

`npx expo prebuild -p ios` **refuses to run on Windows**: *"Skipping generating the iOS native project
files. Run npx expo prebuild again from macOS or Linux."* WSL is not installed on this machine. `ios/` is
gitignored anyway (CNG) and EAS Build's macOS workers run prebuild themselves, so nothing is lost - but
**no Xcode project, Podfile, Info.plist or entitlements file has ever been generated for this app**, and an
iOS build needs EAS (or a Mac). `pod install` likewise cannot run here.

What stood in for it: `npx expo config --type introspect`, which runs the same Info.plist and entitlements
**mod pipeline** as a dry run and prints the result.

#### Verification actually performed

- `expo config --type prebuild --json` **before and after** `app.config.js`, diffed: the only changes are
  `ios.entitlements['aps-environment']` and `dynamicConfigPath`. Nothing else in the resolved config moved -
  Android package, permissions, `googleServicesFile`, plugins and fonts identical.
- `expo config --type introspect`, both branches: `UIBackgroundModes: ['remote-notification']` (and nothing
  else in it), `aps-environment` = `development` with `APS_ENVIRONMENT` unset and `production` with it set,
  `bundleIdentifier` `com.sanskar0810.uniconnect`.
- `npx tsc --noEmit` clean in **both** projects. `npm test` **10/10**. `npx eslint app.config.js lib/push.ts`
  clean. `npx expo lint` reports 30 pre-existing problems, **none in any file this phase touched** (they are
  in the feed, sheet, splash, date-field and Google-button components).
- `git check-ignore`: `FCM V1 key.json` is ignored; `google-services.json` is tracked, which is right - it
  holds public identifiers only. `.p8`, `.p12`, `.mobileprovision` and `*service_account*.json` are all
  ignored. **If `GoogleService-Info.plist` is ever added it may be committed on the same reasoning; a `.p8`
  never may.**
- **Not verified (needs an Apple Developer account, an EAS iOS build and a physical iPhone):** everything
  that actually runs on iOS. No iOS build of this app has ever existed.

#### Owner steps

- [ ] **Close the Firebase "Add Firebase to your Apple app" screen.** Do not register an iOS app; if you
      already did, leave it - just do not download or wire `GoogleService-Info.plist`.
- [ ] Apple Developer Program membership (paid) - nothing below works without it.
- [ ] **APNs Auth Key**: either let EAS create it (`npx eas credentials -p ios` -> *Push Notifications* ->
      *Set up a new key*, easiest), or create it yourself at Apple Developer -> Certificates, Identifiers &
      Profiles -> **Keys** -> **+** -> *Apple Push Notifications service (APNs)* and upload the `.p8` with
      its **Key ID** (on the key's page, and in the filename) and **Team ID** (top right / Membership
      details). **Apple allows the `.p8` download once, ever** - password manager, never this repo.
- [ ] Confirm the App ID `com.sanskar0810.uniconnect` has the **Push Notifications** capability
      (Identifiers -> Capabilities). EAS creates the App ID on the first build if it does not exist.
- [ ] **Still outstanding from phase 17:** upload `FCM V1 key.json` to EAS
      (`npx eas credentials -p android` -> Google Service Account -> FCM V1). Without it Expo accepts
      Android pushes and delivery fails.
- [ ] Recommended: EAS dashboard -> project -> Push -> **enhanced security**, then `EXPO_ACCESS_TOKEN` as a
      Railway secret.
- [ ] Build: `npx eas build -p ios --profile preview` (needs no Mac). Install on a real iPhone - push does
      **not** work on the iOS simulator, in Expo Go, or on the web.

#### Test plan (iOS, physical iPhone)

1. Fresh install -> open -> the system permission dialog appears -> **Allow** -> sign in -> exactly **one**
   **"Welcome to UniConnect"** local notification, text only (phase 27) -> exactly **one**
   `PUT /api/v1/users/me/push-tokens` in the Railway logs (`platform: "IOS"`), and a `push_tokens` row.
2. Reopen, background and foreground the app, visit Settings -> Notifications: **no further** `PUT`.
3. Prove delivery: `POST /api/v1/users/me/push/test` with that account's access token (or Expo's push tool
   with the `ExponentPushToken[...]`). There is no Firebase console step for this project.
4. From a second account, with the app **foregrounded**: send a message, like a post, send a connection
   request. Each should show an **iOS banner** - this is the `setNotificationHandler` path. Then open that
   chat and send again: **no banner** for the chat on screen; the message appears in the thread.
5. Repeat **backgrounded** and **force-quit**. Each tap must land on the right screen: message -> that chat,
   message request -> `/message-requests`, like / comment -> that post's comments, connection -> Activity.
   The force-quit case exercises `getLastNotificationResponse()`.
6. Badge = unread Activity count. Sign out -> exactly one `DELETE /push-tokens` and badge 0.
7. Master switch off (Settings -> Notifications) -> one `PUT /notification-preferences`, then no pushes
   arrive; on again -> one request and they resume.

#### Troubleshooting (iOS)

| Symptom | Cause |
|---|---|
| `apns-token-not-set`, or Expo tickets error | APNs key never uploaded to EAS, or uploaded to the wrong EAS project |
| Pushes work in a `preview` build, silent after TestFlight / App Store | `aps-environment` mismatch - this is what `APS_ENVIRONMENT` exists to prevent. Check with `codesign -d --entitlements :- <app>` |
| `no valid "aps-environment" entitlement string` at launch | The provisioning profile has no push capability; enable it on the App ID, then let EAS regenerate the profile |
| No token at all and no error in the UI | iOS **simulator** (never works), or permission not granted - `syncPushRegistration` swallows both by design |
| Notification arrives but the tap goes nowhere | A `data.kind` the app does not know - the drift fixed in this phase |
| Delivered but never shown while the app is open | `setNotificationHandler` returned `shouldShowBanner: false`, or a second notification library took the delegate |
| 429 on `/push-tokens` | Per-user limiter, 20/hr (phase 18d). Registration pauses for `Retry-After` |
| Bundle ID mismatch | `app.json` `ios.bundleIdentifier` must equal the App ID exactly; it cannot be changed after the first build |

#### Commit

Not committed. `SRM_SocialNetwork/{app.json, app.config.js, eas.json, lib/push.ts}` - note that
`lib/push.ts`, `context/PushContext.tsx`, `app/(tabs)/index.tsx`, `app/notification-settings.tsx` and
`context/AuthContext.tsx` still carry the **uncommitted phase 18e / 18f** edits as well.

---

### Phase 21 - Admin banners pinned and dismissible, promotions inside the feed (17 October 2026)

On top of phase 20, branch `Admin-Panel-Connection`. **Mobile only; no backend change, no admin-server
change, no schema change, no migration.** The admin dashboard and its API are untouched - they were
already correct.

Reported: banners and a promotion added in the dashboard showed as **active** there but never appeared
in the app. Two separate things were wrong, and one of them was not a bug at all but a missing setting.

#### What was actually wrong

| Checked | Result |
|---|---|
| Admin server running | Yes - `0.0.0.0:4100`, reachable on `localhost` **and** on the LAN IP `192.168.1.4` (both 200) |
| `GET /public/app-content` | Correct: **1 banner, 1 promotion**, 1 club, both live, valid Cloudinary URLs |
| `config.surfaces` | `banners` and `promotions` both `enabled`, both `sections: ["UNILIFE"]` |
| Render path | Intact - `SectionFeed`'s list header renders `<AdminFeedHeader section={section} />` |
| `EXPO_PUBLIC_ADMIN_URL` | **Commented out in `SRM_SocialNetwork/.env`** |

So nothing was broken server-side. The app simply had no admin host: `resolveAdminUrl()` falls back to
inferring Metro's host **only when `__DEV__`**, and returns `null` otherwise - which switches the whole
feature off silently, by design (rule 1 in `lib/adminContent.ts`: a failure and "switched off" are
deliberately indistinguishable on screen). Note that `EXPO_PUBLIC_API_URL` in the same file was already
set by hand to `http://192.168.1.4:4000` - the admin URL is the one that was left to inference.

**That silent-by-design rule is right for a member and useless for whoever published the banner.** It is
why this took a code read to diagnose rather than a glance at a log.

#### Changes

- **`.env`** - `EXPO_PUBLIC_ADMIN_URL=http://192.168.1.4:4100`, set explicitly the same way
  `EXPO_PUBLIC_API_URL` already was, with the hosted-server line kept commented beneath it. (`.env` is
  gitignored, so this is this machine only - see "Owner steps" for release builds.)
- **`lib/adminContent.ts`** - a `__DEV__`-only `devLog`. On start it prints the resolved admin host, or
  a line saying the feature is off and naming the variable to set; each fetch prints the row counts and
  which sections banners and promotions are configured for, or the status / error when it fails. Release
  builds log nothing and **nothing is ever shown in the UI**, so rule 1 is intact for members while the
  silence is no longer total for whoever is debugging it.
- **`lib/dismissedBanners.ts` (new)** - banner ids closed with the "x", in `preferenceStorage`, newest
  first, capped at 50. Per device rather than per account on purpose: closing a notice is about this
  phone's screen, not about who is signed in. A module-level cache plus a listener set means every
  mounted feed updates at once without a context.
- **`components/admin/AdminBlocks.tsx`** - `AdminBanners` takes `onDismiss` and draws a round "x" over
  the top-right of the strip. It closes **the banner currently on screen**, not the whole strip: each is
  a separate notice, and refusing today's should not refuse tomorrow's. The button is overlaid rather
  than placed beside the image so closing one never changes the strip's height and the feed cannot jump
  under a reading finger; it is deliberately **not themed** (dark scrim, white glyph) because it sits on
  artwork, and the theme's `onAccent` is near-black in dark mode. `index` is clamped (`current`) so
  dismissing the last banner cannot leave it past the end.
- **`components/admin/AdminFeedHeader.tsx`** - **banners are now always first**, ahead of the dashboard's
  `order`, which is what "pinned to the top of the feed" means; `order` still decides everything else.
  Dismissed ids are filtered out before `maxItems` is applied. Promotions are **no longer rendered here
  at all**.
- **`lib/feedRows.ts` (new)** - `interleavePromotions` and `feedRowKey`. Free of React Native and Expo
  imports, the same way `lib/adminConfig.ts` is, so the ordering rules can be tested on their own.
- **`components/SectionFeed.tsx`** - the list is now `FeedRow[]` (a tagged `post` or `promotion`) instead
  of `Post[]`. Promotions are slotted in by priority, capped by the dashboard's `maxItems` and only in
  the half of the home page its `sections` names, exactly like the surfaces above the feed.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Banners above or inside the dashboard's `order` | **Always first** | The owner asked for them pinned to the top. `order` still orders the rest, so the dashboard keeps the choice that is actually about layout |
| What the "x" closes | The banner on screen, not the strip | Each banner is its own notice from the admin. Closing one must not opt someone out of the next one |
| Where a dismissal is kept | Device, by banner id | Refilling a banner under the same id stays dismissed; publishing a new one reappears for everyone - what an admin expects |
| First promotion's position | After `POSTS_BETWEEN_PROMOTIONS` (5) posts, never at the top | The top belongs to the banners; a promotion as the first card reads as an advert for the app rather than something in the feed |
| A feed shorter than one gap | Gap shrinks to the feed's length, so one still shows after the last post | Otherwise a quiet section shows none at all, and an admin who publishes one and sees nothing cannot tell that from it being broken. **This was a bug in the first cut of this phase** - the original guard returned no promotions below 5 posts, which is exactly the state of this database |
| Repeats | Each promotion used at most once | A long scroll should not show the same card twice |
| Promotion card itself | Unchanged (`AdminPromotionCard`) | It already looked like a feed card; only where it is rendered changed |

#### Verification actually performed

- The admin API, directly: `GET /public/app-content` on `localhost:4100` and on `192.168.1.4:4100` -
  both 200, 1 banner and 1 promotion, `priority: 0`, live Cloudinary URLs, config as above.
- **The app's own browser context** (Expo web on :8091 against the local API), console:
  `[admin-content] admin server: http://192.168.1.4:4100` then
  `[admin-content] loaded {banners: 1, promotions: 1, announcements: 0, clubs: 1, …}`. This is the proof
  that the fetch, the host resolution and the parsing all work from inside the app - which is the half
  that was failing.
- `npm test` **22/22** (10 existing + **12 new** in `lib/__tests__/feedRows.test.ts`): priority order,
  ties keeping server order, each promotion used once, the first one after 5 posts and never at the top,
  repeats every 5, a 3-post feed still getting one after its last post, a 1-post feed, no duplication on
  a short feed, posts never removed or reordered, and keys that cannot collide when a post and a
  promotion share an id.
- `npx tsc --noEmit` clean for the app **and** for the tests' own tsconfig; `npx eslint` clean on all six
  changed files.
- Expo web reloaded with every change in it: bundles, and the only console errors are the known
  pre-existing signed-out 401s from the mounted Home anchor (phase 17, "Known issues").
- **Not verified:** the blocks rendered in a real signed-in feed - the same gap phase 19 left. Reaching
  the feed needs a student OTP sign-in, which was not done here. So the pixels (a banner pinned above
  the first post, its "x", a promotion sitting between two posts) have still not been seen by anyone.

#### Owner steps

1. **Restart Metro with `--clear`.** `EXPO_PUBLIC_*` values are inlined into the bundle at build time, so
   a running Metro will not pick up the new `.env` line on its own.
2. Open UniLife (**not** UniLearn - both surfaces are configured for `UNILIFE` only; change that under
   each surface's **Show in** in the dashboard if you want them in both halves).
3. Watch the Metro console for `[admin-content]`. It now says either the host it resolved and what it
   loaded, or exactly why there is nothing to show.
4. **If you are testing on an installed preview / release APK, this `.env` change does nothing for it.**
   `__DEV__` is false there, so without `EXPO_PUBLIC_ADMIN_URL` compiled in, the feature is off - which
   is the state phase 19 recorded as "not live for anyone". To test on a build, either add
   `EXPO_PUBLIC_ADMIN_URL` to `eas.json` (a LAN IP works for an on-LAN phone; it does **not** belong in
   the `production` profile) or host the admin server over HTTPS first and set it to that origin.
5. Promotions show after every 5 posts. With fewer than 5 posts in a section, one shows after the last
   post.

#### Commit

Not committed. New: `lib/dismissedBanners.ts`, `lib/feedRows.ts`, `lib/__tests__/feedRows.test.ts`.
Changed: `lib/adminContent.ts`, `components/admin/AdminBlocks.tsx`,
`components/admin/AdminFeedHeader.tsx`, `components/SectionFeed.tsx`,
`lib/__tests__/tsconfig.json`. `.env` is gitignored and is not part of any commit.

---

### Phase 22 - Notices in the app, and a single-university dashboard (17 October 2026)

On top of phase 21, branch `Admin-Panel-Connection`. **Mobile and the admin dashboard; no
`Backend/` change, no main-app migration.** Two new `admin_*` tables are created by the admin
server at start-up (`IF NOT EXISTS`, additive). The admin half is written up in
`UniConnect_Admin/Admin_Progress.md`, phase 4; this entry is the app and the decisions.

Four things were asked for. One of them had already been fixed.

#### "Clubs created in the dashboard are not visible in the app"

Not a bug in either codebase. The club `Theia` is scoped to SRMUH, all 16 members are SRMUH,
and the admin API returned it correctly when asked with that scope - checked directly. The app
had **no admin host**: `EXPO_PUBLIC_ADMIN_URL` was unset, which switches clubs, banners,
promotions and announcements off together. That is phase 21's fix, and it covers this too.

#### Notices - a new surface

The one block a member **cannot dismiss**. That is the whole point of it: an exam date, a campus
closure, a safety notice. It is close enough to a banner to be confusing, so the differences are
worth stating plainly:

| | Banner | **Notice** |
|---|---|---|
| Dismissable | Yes, an "x" per banner (phase 21) | **No** |
| Content | Always an image | **Text, an image, or both** |
| Placement | One `sections` setting for the whole surface | **Each notice picks its own halves** |

- **`lib/notices.ts` (new)** - `pickNotices`. Free of imports entirely, like `lib/feedRows.ts`,
  so the placement rules can be tested on their own. There are **two gates and they mean
  different things**: the surface config is the master switch, the cap, and an outer placement
  gate; the notice's own `sections` is the admin's choice when writing it. A notice appears only
  where both agree. Highest priority first; the list is copied before sorting, because it
  belongs to React Query's cache.
- **`components/admin/AdminBlocks.tsx`** - `AdminNoticeCard`: tinted, labelled "Notice", an
  optional image, optional text, an optional link, and deliberately **no "x" anywhere**.
- **`components/admin/AdminFeedHeader.tsx`** - the pinned region is now ordered by how hard each
  block is to get rid of: **notices** (cannot be dismissed) → **banners** (dismissable) → the
  rest in the dashboard's own `order`. The dashboard still decides whether each surface appears
  and how many; what it no longer decides is whether something a member can swipe away sits
  above something they cannot.
- **`lib/adminConfig.ts` / `lib/adminContent.ts`** - `notices` added to `ADMIN_SURFACES`, to the
  defaults (on, both halves, 3 at a time, **first in the order**) and to `reconcileAppConfig`.
  `readNotices` drops any row with neither text nor an image, and any row naming no section this
  build knows - an empty card, or a card with no home, would both be worse than no notice.

#### University options removed from the dashboard

UniConnect serves one university, so the choice was noise on every content form and a filter
with one useful value. Removed from Announcements, Clubs, Notifications (the "One college"
audience), Users and Posts & moderation, along with the shared `useColleges()` helper. The
`university_id` columns and the public queries that read them **stay**, so rows written before
today keep working; what went away is being asked. The read-only **Campus** page is unchanged -
it is a view of the data, not an option, and the only place the department structure is visible.

#### Scheduled push notifications

A send that is not "now" cannot be an in-memory job, because the point of scheduling is that it
survives a restart - so it is a row, with a worker claiming due rows via
`FOR UPDATE SKIP LOCKED`. The audience is resolved **when it runs**, and a row that came due
while the server was down is still sent, but only within two hours. Details in
`Admin_Progress.md` phase 4.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Notice placement: surface config or per notice | **Per notice**, with the surface as an outer gate | "Posted in both UniLife and UniLearn as per admin's choice" is a choice made when writing one. The surface switch stays so the whole thing can still be turned off centrally |
| Where notices sit | Above banners, above the dashboard's `order` | Ordered by how hard each is to dismiss. A notice nobody can close must not end up under a banner they can |
| Text-only notices | Allowed, and the database enforces "text or image" | It is the common case - most notices are a sentence. A CHECK rather than trusting every caller |
| Can a notice be dismissed | **No**, and no hiding it per device either | Asked for explicitly, and it is the difference from a banner. The pressure this creates is handled by telling the admin to set an end date |
| What stops a notice living forever | The schedule window, and the form saying so | There is no member-side escape, so the only control is the admin's. The dashboard says it on the form |
| Removing colleges | Stop asking; keep the columns | Dropping `university_id` would be a migration with nothing to gain, and would break rows that already carry the SRMUH id |
| Scheduled sends | A row, not a timer | A timer dies with the process. The whole value of scheduling is surviving a deploy |

#### Verification actually performed

- **App:** `npx tsc --noEmit` clean, and clean for the tests' own tsconfig. `npm test`
  **32/32** - 10 existing (two updated for the new surface), 12 from phase 21, and **10 new** in
  `lib/__tests__/notices.test.ts`: sections honoured in both halves, both-halves notices,
  priority order, ties keeping server order, `maxItems` applied after sorting, the surface switch
  overriding every row, the surface limited to one half while a notice asks for both, a notice
  naming no section, an empty list, and that picking does not mutate its input.
- **Admin:** `npm test` **46/46** (9 new over the scheduler's grace window). `npm run build`
  clean (2,711 modules). `tsc` clean on both halves.
- **Admin, live:** a second instance on **port 4101** against the real database (the owner's
  server on 4100 was left running and untouched). Starting it created `admin_notices` and
  `admin_scheduled_notifications`. `/public/app-content` now carries `notices`, and
  `config.surfaces` / `config.order` both include it. `/public/notices/active` returns 200 with
  an ETag. **`npm run smoke` 111/111** (was 89), including 13 new notice checks and 8 new
  scheduling checks - create, the refusals, edit, End now, delete, cancel, cancel-twice-409.
- **Not verified:** the two new dashboard pages rendered in a browser - reaching them needs an
  admin sign-in, which was not done. They typecheck, every component they import exists, the
  production bundle builds with them in it, and the login screen loads with no console errors.
- **Not verified:** a notice or a scheduled push seen on a phone. Same gap as phases 19 and 21 -
  nobody has signed into the app as a student yet.

#### Owner steps

1. **Restart the admin server on 4100.** It is still running the pre-phase-4 code, so it has
   neither the new tables nor `/api/notices`. A restart creates both.
2. Dashboard → **Content → Notices → New notice**: write one, tick UniLife and/or UniLearn, give
   it an end date. Then **Notifications**, set *When* to a few minutes out and check it appears
   under **Scheduled**.
3. In the app (Metro restarted with `--clear`, phase 21), open UniLife: the notice should sit
   **above** the banner, with no "x" on it.
4. Decide whether 3 notices at once (`App screens → Notices → How many`) is right.

#### Commit

Not committed. New: `SRM_SocialNetwork/lib/notices.ts`,
`SRM_SocialNetwork/lib/__tests__/notices.test.ts`,
`UniConnect_Admin/server/routes/notices.routes.ts`, `UniConnect_Admin/server/lib/scheduler.ts`,
`UniConnect_Admin/client/src/pages/Notices.tsx`, `UniConnect_Admin/tests/scheduler.test.ts`.
Changed, app: `lib/adminConfig.ts`, `lib/adminContent.ts`, `components/admin/AdminBlocks.tsx`,
`components/admin/AdminFeedHeader.tsx`, `lib/__tests__/{adminConfig.test.ts,tsconfig.json}`.
Changed, admin: `server/lib/{bootstrap,appConfig,cloudinary,push}.ts`,
`server/routes/{public,content,announcements,clubs,notifications}.routes.ts`,
`server/{app,index}.ts`, `client/src/{api.ts,App.tsx}`,
`client/src/components/{shell,app-preview,image-drop}.tsx`,
`client/src/lib/use-load.ts`,
`client/src/pages/{Announcements,Clubs,Notifications,Users,Moderation,AppScreens}.tsx`,
`tests/smoke.ts`, `package.json`.

---

### Phase 23 - Clubs in the Home search bar (17 October 2026)

On top of phase 22, branch `Admin-Panel-Connection`. **Mobile only; no backend change, no admin
change, no schema change, no migration.**

Reported: searching a club's name in the Home search bar finds nothing. It was not a bug -
**Home's search bar only ever searched people.** `UserSearchResults` calls `useUserSearch`,
which hits `/users/search`; clubs live in admin content and were reachable only from the side
drawer's Clubs screen and its own search box. Its placeholder said so ("Search people on
campus..."), but nobody reads a placeholder when they are looking for a club.

#### Changes

- **`lib/clubSearch.ts` (new)** - `matchClubs` (search) and `filterClubs` (the directory).
  Imports nothing at all, like `lib/feedRows.ts` and `lib/notices.ts`, so the matching rules can
  be tested on their own. Matching is **ranked by where the hit is**: a name that starts with
  the text, then a name that contains it, then the category, then the description. Typing "the"
  therefore puts **Theia** first rather than a club that happens to say "the" in its blurb.
- **`components/ClubCard.tsx` (new)** - lifted verbatim out of `app/clubs.tsx`. A club that
  looks different depending on how you found it reads as two different things, so Home and the
  directory now draw the same card.
- **`components/ClubSearchResults.tsx` (new)** - the matched clubs, a "See all" link to the
  directory, and a "People" heading underneath. Returns `null` when nothing matches, when the
  dashboard has clubs switched off, or when there is no admin server - so with no club match the
  results look exactly as they did before.
- **`app/(tabs)/index.tsx`** - passes it as `ListHeaderComponent` to the existing
  `UserSearchResults`. That is the whole wiring: **the chat "+" and the group member picker use
  the same component and are deliberately untouched**, because searching for someone to message
  should not offer clubs. Placeholders updated to "Search people and clubs..." /
  "Search people, faculty and clubs...", and the idle hint now mentions clubs.
- **`app/clubs.tsx`** - now uses `filterClubs` and the extracted card instead of its own inline
  copies of both.
- **`components/UserSearchResults.tsx`** - the empty state's title is "No people found" (was "No
  users found"), because on Home it can now sit directly under a list of matched clubs, where
  "no users found" reads as "nothing found".

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Clubs above or below people | **Above** | Clubs are a small, precise set and there are only ever a handful. Under a page of people is the same as not having them - which is the complaint |
| How many clubs | **3**, capped in `matchClubs` | Enough to cover any real search; few enough that they cannot crowd out the people below |
| Compact row or the full card | **The full card** | It already carries the logo, what the club is and its sign-up links, so there is nothing to tap through to - the result *is* the answer. There is no per-club route to navigate to anyway |
| Minimum query length | **2**, the same as the people search | One bar, so one threshold; starting at one character would make clubs appear and the people list sit empty |
| Where the data comes from | Admin content already in memory | **No new request.** A club appears the instant it is typed, while the people search is still in flight |
| Should the chat "+" show clubs | **No** | You cannot message a club. Only Home passes the header |
| Directory vs search behaviour | `filterClubs` shows everything when idle and has no minimum; `matchClubs` shows nothing until 2 characters | A directory you are narrowing and a result set are different things. A test asserts the two agree on what *matches* |

#### Verification actually performed

- `npm test` **49/49** (was 32) - **17 new** in `lib/__tests__/clubSearch.test.ts`: name,
  category and description matches, case and whitespace, name beating description, a
  starts-with beating a contains, ties keeping the admin's order, no match being an empty list
  rather than everything, the minimum length, the cap, no mutation of the input, the directory
  filter showing everything when idle and having no minimum, and that search and filter agree on
  what matches.
- **Against the live admin API** (`/public/app-content` on :4100, the real `Theia` club):
  "th", "the", "theia" and "THEIA" all find it; "zz" finds nothing.
- `npx tsc --noEmit` clean, and clean for the tests' own tsconfig.
- `npx expo export --platform web` **bundles clean - 3,656 modules**, with the new components in
  it.
- `npx eslint` clean on every file this phase touched. (`npx expo lint` still reports the
  pre-existing `set-state-in-effect` error in `app/(tabs)/index.tsx:107`, confirmed present in
  `HEAD` and untouched here.)
- **Not verified:** the results on screen. Reaching Home's search needs a student sign-in, which
  has still not been done - the same gap as phases 19, 21 and 22.

#### Owner steps

1. Reload the app (Metro restarted with `--clear` if `.env` changed since, phase 21) and type
   **"theia"** into the Home search bar: the club card should appear above a "People" heading.
2. Check the chat **"+"** still searches people only.
3. If clubs should also be findable from somewhere else (the chat picker, a global search), say
   so - the matcher is shared and it is a one-line addition per surface.

#### Commit

Not committed. New: `lib/clubSearch.ts`, `lib/__tests__/clubSearch.test.ts`,
`components/ClubCard.tsx`, `components/ClubSearchResults.tsx`. Changed: `app/(tabs)/index.tsx`,
`app/clubs.tsx`, `components/UserSearchResults.tsx`, `lib/__tests__/tsconfig.json`.

---

### Phase 24 - A club page, opened from the search result (17 October 2026)

On top of phase 23, branch `Admin-Panel-Connection`. **Mobile only; no backend change, no admin
change, no schema change, no migration.**

Phase 23 put clubs in the Home search bar but gave them nowhere to go: the result was the whole
directory card, on the reasoning that it already carried everything so there was nothing to tap
through to. With a real club page that reasoning no longer holds, and this phase replaces it.

#### Changes

- **`app/club/[id].tsx` (new)** - a club laid out like a member's profile: a cover band, the
  logo overlapping it, the name, what it is, the description, then its links as full-width
  buttons. The club's own `coverUrl` is used as the cover when it has one; otherwise the same
  tinted gradient `ProfileCard` uses.
  - **No request behind it.** Clubs arrive with the rest of the admin content and are already in
    memory, so opening one is instant and keeps working offline for as long as that cache lives.
  - The flip side is that a club is only findable here if it is in that payload, so a missing id
    says **"This club is no longer listed"** rather than spinning forever. "Still loading" is
    distinguished from "genuinely absent" by whether any clubs have arrived at all -
    `useAdminContent` never errors by design, so that is the only signal available.
- **`components/ClubLogo.tsx` (new)** - the club equivalent of `Avatar`: the logo, or the club's
  initial when it has none. Shared by the page, the search row and the directory card, so a club
  is recognisable wherever it turns up.
- **`components/ClubResultRow.tsx` (new)** - a compact row, deliberately the same shape and
  density as `UserResultRow`, because on Home the two sit in **one list** and a result that looks
  different reads as a different kind of thing. It replaces the full card in search results.
- **`components/ClubSearchResults.tsx`** - renders rows instead of cards; each opens
  `/club/[id]`.
- **`components/ClubCard.tsx`** - the directory card is now pressable and opens the same page, so
  however you reach a club you land in one place. **The link chips stop propagation**: someone
  who came to the directory for the sign-up form should not have to open a page to reach it, and
  without that the card underneath also fires and the page opens on top of the browser the link
  just launched.
- **`app/_layout.tsx`** - `club/[id]` registered with `slide_from_right`, the same as
  `user/[id]`, which is the screen it is modelled on.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Search result: card or row | **Row** | There is somewhere to go now. A row is scannable, matches the people below it, and does not push them off the screen |
| Where the page gets its data | The admin content already in memory | No request, instant, and works offline. A club page is not worth a round trip for data the app is already holding |
| A club id that is not in the payload | "No longer listed", not a spinner | The dashboard can delete a club, and a stale link must say so rather than hang |
| Directory card tappable | **Yes**, with the link chips excepted | Two ways into a club that behave differently is the kind of inconsistency nobody reports but everybody notices |
| Cover image | The club's own, falling back to the profile gradient | Most clubs have no cover; the page should not look broken without one |
| Posts on a club page | **Not built** | Clubs are admin content with no link to `posts` - there is no "posts by this club" to show. Adding one would need a real clubs table in the main app |

#### Verification actually performed

- `npx tsc --noEmit` clean, and clean for the tests' own tsconfig. `npm test` **49/49**
  (unchanged - this phase is presentation; the matching rules it builds on are the ones under
  test).
- `npx expo export --platform web` bundles clean and **emits `/club/[id]` as a route** (25 KB)
  alongside `/clubs`; `.expo/types` has the typed route, so `router.push({ pathname:
  '/club/[id]', params: { id } })` is type-checked rather than a string.
- `npx eslint` clean on every file this phase added or changed. (`app/_layout.tsx` still reports
  the pre-existing `set-state-in-effect` error at line 82, confirmed present in `HEAD`; this
  phase's change to that file is one added line.)
- **Not verified:** the page on screen. Reaching Home's search still needs a student sign-in,
  which has not been done - the same gap as phases 19 and 21-23.

#### Owner steps

1. Search a club name on Home, tap the row, and check the page: cover, logo, name, category,
   description, and each link opening the browser.
2. Open the same club from the drawer's directory and confirm it lands on the same page, and
   that tapping a link chip there still opens the link rather than the page.
3. Decide whether the club page should carry anything the dashboard does not collect yet -
   members, events, a "follow" - all of which would need new admin fields first.

#### Commit

Not committed. New: `app/club/[id].tsx`, `components/ClubLogo.tsx`,
`components/ClubResultRow.tsx`. Changed: `components/ClubCard.tsx`,
`components/ClubSearchResults.tsx`, `app/_layout.tsx`.

### Phase 25 - A picture is optional, and every warning says what is missing (18 October 2026)

On top of phase 24, branch `Admin_implementation-fixes`. Two pieces of member feedback, both
about the same thing: the app knew what it wanted and would not say so.

1. Registration **demanded a profile photo**. Members who had none to hand could not get in.
2. "Some details need attention" did not say *which* details, and on three screens the submit
   button was simply greyed out with no explanation at all.

This also closes the long-standing open question at Next steps item 4, "Decide on the
registration photo" (open since phase 9).

#### 1. The picture

A member now has exactly one picture, and it is never required:

```
  a photo they uploaded   ->  avatarUrl
  a built-in avatar       ->  avatarPreset = MALE | FEMALE
  neither                 ->  their initials, as before
```

- **New enum `AvatarPreset` and column `users.avatarPreset`**, with
  `CHECK users_avatar_choice_check` so a row can never hold both a photo and an avatar. The API
  clears the other side on every write; the CHECK makes it a rule regardless of caller, per the
  project's own convention.
- **`avatarPreset` is NOT derived from `users.gender`.** Gender is private - `serializeUser`
  only, by design since phase 9 - and the picture is on every post, comment, chat row and search
  result. Deriving one from the other would have published a field the app promises to keep to
  the account itself. The member picks the avatar; the two choices simply happen to be named
  Male and Female, which is what was asked for.
- **`isProfileComplete` no longer looks at the picture at all** (`src/lib/serializers.ts`), and
  `saveProfile` no longer throws "Add a profile photo". The comment there says not to add it
  back.
- **`components/AvatarArt.tsx` (new)** - the two avatars are **drawn in SVG**, not shipped as
  bitmaps: they stay sharp from 24 px (a mutuals row) to 96 px (the registration form), and they
  follow the theme. Identical figures differing only in the hair, in theme colours - no
  blue-for-boys, pink-for-girls. The figure is `brand`; the hair is `subtleForeground`, chosen
  over `primary` because `primary` inverts to near-white in dark mode and read as white hair.
- **`components/Avatar.tsx`** gains a `preset` prop and falls back photo -> avatar -> initials.
  All ~20 call sites pass it, including the chat screen's `Row` projection - otherwise a chosen
  avatar would have appeared on some surfaces and not others.
- **The registration card** now offers Male, Female and Upload side by side, with "Use my
  initials instead" under them. Tapping the avatar already chosen clears it.

#### 2. Saying what is missing

| Where | Before | Now |
|---|---|---|
| `ProfileForm` | "Some details need attention." | One problem: `Gender: Choose an option`. Several: `3 details need your attention: Name, Department and Gender.` Each field keeps its own inline message |
| `ProfileForm`, when the **server** refuses | The raw API sentence | `details: [{field, message}]` is mapped onto the matching fields, so a server-side refusal highlights fields exactly like the form's own checks |
| `app/profile-setup.tsx` header | "Your profile is missing something it now needs." | "Add your department and your designation to continue." |
| `app/create-group.tsx` | **Create greyed out**, no reason given | Tappable; says `Still needed: a group name and 2 more people.` |
| `app/create-post.tsx` | **Post greyed out**, no reason given | Tappable; `validate()` already had precise messages, so they are shown - and toasted, because the button is in the header while the banner is at the foot of a long form |
| `components/GoogleSignInButton.tsx` | Disabled until the consent box is ticked, silently | Tappable; says to tick the box |
| **Every** rejected request body (API) | `Invalid request body` | `fullName: Enter your full name; gender: Choose an option` - `src/middleware/validate.ts`. Affects every form in the app, not only this one |

`lib/formErrors.ts` (new) holds the phrasing, and `lib/profileValidation.ts` gained
`FIELD_LABELS`, the on-screen field order, `describeIssues()` and `fieldErrorsFromApi()`.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Derive the avatar from `gender`? | **No** - the member picks it | Gender is private to the account; the picture is public. Deriving it would leak gender |
| A third "neutral" avatar? | **No** - the initials are that | Two avatars were asked for, and the initials already fill the gap without claiming anything about anyone |
| Photo and avatar together? | **Mutually exclusive**, enforced by a CHECK | "What is this member's picture?" must have exactly one answer |
| Picking an avatar when a photo exists | Clears the photo and **deletes the Cloudinary asset** | Otherwise a direct URL keeps serving a photo the member thought they had replaced |
| Bitmaps or drawn avatars? | **Drawn (SVG)** | Sharp at every size, themeable, no binary assets in the repo, nothing to download |
| Required-ness of the picture | Gone entirely, not "required once uploads are on" | That conditional rule is precisely what members hit. The comments say not to reinstate it |
| Greyed-out submit buttons | **Made tappable** wherever a precise reason exists | A disabled button cannot explain itself; it is the same dead end in a different costume |
| Listing fields or quoting messages | One problem quoted in full; several named by label | With one there is nothing to go looking for; with several, a list of labels is shorter than a wall of sentences and the inline errors carry the detail |

#### Verification actually performed

- `npx tsc --noEmit` clean in both `SRM_SocialNetwork/` and `Backend/`.
- `npm test` **67/67** (was 49/49): 18 new in `lib/__tests__/profileValidation.test.ts`, which
  pins down that a complete profile needs no picture, that no rule option can ask for one again,
  the exact wording of the one-problem and several-problem warnings, and the mapping of the
  server's field errors.
  - The test script now loads `lib/__tests__/resolve-ts.mjs`, a 12-line `--import` hook that
    retries a failed relative specifier with `.ts`. Without it Node's ESM resolver cannot load
    any app module that imports another one, which is why every testable module had been written
    import-free until now. **App source is unchanged by this** - nothing in the bundle knows the
    hook exists, and Metro never sees it.
- `npx expo lint`: 29 errors, every one pre-existing (`Date.now` in render, setState in effects,
  Reanimated immutability) and none on a line this phase added.
- **The two avatars were rendered and looked at**, at 96/56/44/38/28/24 px in light and dark,
  across three shape variants and three hair colours before the final pair was chosen. The first
  attempt read as a hood, and in dark mode as white hair; both were fixed.
- **Not verified:** anything against the database or on a device. The migration has not been
  applied, so no sign-in, no save and no smoke suite has been run against this.

#### Owner steps, in order

1. **Apply the migration** - nothing works until it is. Per `Backend/DATABASE.md`:
   `npm run db:apply prisma/migrations/20261018000000_avatar_preset/migration.sql`, then
   `npm run db:record`, then `npm run prisma:generate`. Rollback is `rollback.sql` in the same
   folder. Railway's pre-deploy `prisma migrate deploy` picks it up on the next deploy; **deploy
   the API before shipping an app build**, because the app reads `avatarPreset`.
2. `npm run smoke:profile` - it now asserts the opposite of what it used to: setup without a
   photo succeeds with uploads on, an avatar can replace a photo, the old asset is deleted, and a
   photo plus an avatar in one body is refused.
3. On a device or the web build: register a fresh account **without touching the picture** and
   confirm it lets you through; then pick each avatar and check it appears on your profile, on a
   post, in a comment, in the chat list and in search. Then upload a photo and confirm the avatar
   is dropped.
4. Submit the registration form empty and read the warning; do the same on New group and on a new
   post.
5. Decide whether two avatars are enough, and whether anything else should offer them.

#### Commit

Not committed. New: `SRM_SocialNetwork/components/AvatarArt.tsx`,
`SRM_SocialNetwork/lib/formErrors.ts`,
`SRM_SocialNetwork/lib/__tests__/profileValidation.test.ts`,
`SRM_SocialNetwork/lib/__tests__/resolve-ts.mjs`,
`Backend/prisma/migrations/20261018000000_avatar_preset/` (migration + rollback).
Changed, backend: `prisma/schema.prisma`, `src/lib/serializers.ts`,
`src/schemas/profile.schema.ts`, `src/services/profile.service.ts`, `src/middleware/validate.ts`,
`scripts/profile-smoke-test.ts`. Changed, app: `components/Avatar.tsx`,
`components/ProfileForm.tsx`, `components/GoogleSignInButton.tsx`, `lib/profileValidation.ts`,
`types/index.ts`, `app/profile-setup.tsx`, `app/create-group.tsx`, `app/create-post.tsx`,
`app/chat/[id].tsx`, `package.json`, plus the `<Avatar>` call sites in
`app/(tabs)/chats.tsx`, `app/(tabs)/notifications.tsx`, `app/(tabs)/profile.tsx`,
`app/comments.tsx`, `app/group-info/[id].tsx`, `app/join-requests/[postId].tsx`,
`app/message-requests.tsx`, `app/settings.tsx`, `app/user/[id].tsx`,
`components/AuthorHeader.tsx`, `components/ConnectionUI.tsx`, `components/PostBlocks.tsx`,
`components/SideDrawer.tsx`, `components/UserResultRow.tsx`. Changed, admin (untracked):
`UniConnect_Admin/server/routes/users.routes.ts` - "clear the picture" now clears the built-in
avatar too.

### Phase 26 - The society page finished: what's on, when it meets, how to reach it (18 October 2026)

On top of phase 25, branch `Admin_implementation-fixes`. Phase 24 built the society page and
phase 24's own follow-up left the question open: "decide whether the club page should carry
members, events or a follow - each would need new admin fields first." Decided: **events, plus
where it meets and how to reach it.** A follow and a members list were both turned down, for the
reasons in the table below.

The page previously showed every field the dashboard collected - a name, a category, a
description and some links - which is why it read as a stub. Nothing said what the society
actually *does*. The new fields are admin-owned like the rest, so next week's event reaches
students with no app release.

#### What the page has now

```
  cover · logo · name · category · description     (unchanged, phase 24)
  What's on        -> upcoming events, soonest first, "On now" while one is running
  When and where   -> "Thursdays, 6pm" · "Block C, Room 204"
  Links            -> unchanged
  Get in touch     -> the society's address, opening a mail composer
```

Every block renders only when the dashboard has filled it, so a society with nothing but a name
looks the same as it did rather than showing four empty headings.

#### The admin side

Covered in full in `UniConnect_Admin/Admin_Progress.md` phase 5. In short: three columns on
`admin_clubs` (`meets_at`, `meets_where`, `contact_email`), a new `admin_club_events` table with
`ON DELETE CASCADE` from its society, CRUD under `/api/clubs/:id/events`, an Events dialog in
the dashboard, and `/public/clubs` carrying the new fields plus **only the events that have not
finished**, five per society at most.

#### The app side

- **`lib/clubEvents.ts` (new)** - `hasEnded`, `isHappeningNow`, `upcomingEvents`. The admin
  server already filters finished events out, but **the app holds the admin payload in memory
  and reuses it for as long as that cache lives**, so an event can end while the page is open.
  Deciding it again here is what stops a society advertising last Tuesday. An event is over once
  its **end** has passed, not its start - an open day is still on at four in the afternoon.
- **`lib/adminContent.ts`** - `AdminClubEvent`, and the clubs array is now read by a real
  `readClubs()` rather than passed through `asArray`. Each field is read rather than trusted: an
  event with no title or an unparseable start is dropped, and an end earlier than its start
  becomes null, because every "is it over?" test reads the end first and would otherwise think
  the event finished before it began.
- **`app/club/[id].tsx`** - the three new blocks, plus `Block`, `Detail` and `EventCard`.
  `upcomingEvents` is called on every render, deliberately **not** memoised on the events array:
  "still to come" depends on the clock, so a memo keyed on an unchanged list would keep a
  finished event on screen.

#### Design decisions

| Question | Decision | Why |
|---|---|---|
| Events, members, or a follow? | **Events**, with meet and contact details | The two questions a student opens a society page with. A follow needs per-member state - a table in the main app's Postgres, endpoints, notifications - and is a feature in its own right, not a page |
| Office bearers / members | **No** | The dashboard has no link between a society and real accounts, so any list would be admin-typed names. That is a directory of strings, not members |
| A new table, or reuse `admin_announcements`? | **New table** | An announcement is platform-wide and authorless; an event belongs to one society and expires. Sharing a table would mean a column saying which kind each row is |
| Where events are filtered | **Server and app, both** | The server keeps the payload small; the app keeps it honest while cached. Neither alone is enough |
| "Meets" as a date column | **No - free text** | "Thursdays, 6pm, odd weeks" is the truth far more often. A date column would have forced a lie |
| How many events per society | **5**, server-side | The app holds every society's events in memory at once; a weekly society would grow the payload without bound |
| Past events | Listed in the dashboard, **never sent to the app** | Someone running a society needs to see what already ran; a student does not |
| An event with no end | Over once it starts | Nothing else is known about it, and leaving it up forever is worse than dropping it a little early |
| Contact as a phone number too | **No, email only** | A number on a public page is harder to take back, and `LEGAL_AUDIT.md`'s data inventory would need a new entry. The existing links already carry Instagram and the rest |

#### Verification actually performed

- `npx tsc --noEmit` clean in `SRM_SocialNetwork/`; `npm run typecheck` and
  `tsc -p tsconfig.json --noEmit` clean in `UniConnect_Admin/` (server and client).
- `npm test` **78/78** (was 67/67): 11 new in `lib/__tests__/clubEvents.test.ts` - an event with
  no end is over once it starts, a running one is not, the end decides and not the start, an
  event starting exactly now counts as happening, an unparseable date is treated as over rather
  than shown forever, the list is upcoming-only and soonest-first, ties break stably, the limit
  takes the soonest rather than the first given, and sorting does not mutate its input.
- `npx expo export --platform web` bundles clean and still emits `/club/[id]`.
- `npx expo lint`: the same 29 pre-existing errors as phase 25, none in a file this phase
  touched.
- **Not verified:** the page on screen, and the dashboard's Events dialog. Both need the admin
  server restarted against the shared Postgres (it is still running pre-phase-4 code, so the new
  tables do not exist on it yet) and a student sign-in - the same gap as phases 19 and 21-25.
  The admin smoke suite was extended by 24 checks but, for the same reason, **has not been run**.

#### Owner steps, in order

1. **Restart the admin server.** `createAdminSchema()` runs at startup and is idempotent, so the
   restart creates `admin_club_events` and the three new `admin_clubs` columns. Until then every
   club route 500s on the missing columns.
2. `cd UniConnect_Admin && npm run smoke` - 24 of its checks are new and none has ever run.
3. In the dashboard: **Clubs & societies** -> edit a society, fill Meets / Where / Contact ->
   **Events -> Add event**, a few days out, with a sign-up link.
4. In the app: open that society from the Home search or the drawer directory and check all four
   blocks, the countdown, and that a sign-up link and the contact address both open. Set an event
   to start in a minute and confirm it flips to **On now**, and that one that has just ended
   disappears without a refetch.
5. Decide whether the next event should also show on the directory card and the Home search row -
   the helper is shared, so each surface is about one line - and whether an event should be able
   to notify anyone, which needs a follow first.

#### Commit

Not committed. New: `SRM_SocialNetwork/lib/clubEvents.ts`,
`SRM_SocialNetwork/lib/__tests__/clubEvents.test.ts`. Changed, app:
`app/club/[id].tsx`, `lib/adminContent.ts`. Changed, admin (untracked):
`server/lib/bootstrap.ts`, `server/routes/clubs.routes.ts`, `server/routes/public.routes.ts`,
`client/src/pages/Clubs.tsx`, `tests/smoke.ts`, `Admin_Progress.md`.

### Phase 27 - One welcome notification, with no image (18 October 2026)

Sign-up delivered **two** "Welcome to UniConnect" notifications. Two places asked for notification
permission, and each showed the welcome after a grant:

- `context/PushContext.tsx` - `PushProvider`'s "ask once when the app opens" effect (phase 18e), which
  owns the prompt.
- `app/(tabs)/index.tsx` - a second effect on the Home screen that asked again.

Both scheduled their `enable()` behind a 100 ms timer, so on the first Home render after sign-up they
fired in the same tick. `requestPushPermission()` is single-flight, so both got one system dialog and
both saw `granted` - and both then called `showWelcomeNotification()`. The `welcomeNotificationShown`
preference could not stop the second: the flag was read, and the in-flight guard claimed, only *after*
two `await`s, so both calls passed the check before either wrote. Two notifications.

Fixed in two places, either of which alone would have done it - the pair makes a third call site safe:

- **Home no longer asks.** The effect and the `usePush` import are gone from `app/(tabs)/index.tsx`;
  `PushProvider` is the single owner of the prompt, as phase 18e intended.
- **`showWelcomeNotification()` is genuinely single-flight** (`lib/push.ts`): `welcomeNotificationInFlight`
  is now claimed **synchronously, before the first `await`**, and released in `finally`.
- **`AuthContext.adoptSession` sequences its two calls.** `resetWelcomeNotification` and
  `showWelcomeNotification` were both fired unawaited, so the read in one raced the write in the other;
  the show is now chained off the reset.

**The image is removed.** The welcome notification is text only, on both platforms:

- `lib/push.ts`: `welcomeAttachment()` (the iOS attachment, copied to the cache) and the `attachments`
  field are deleted, with the `expo-asset` and `expo-file-system` imports they needed. Both packages stay
  in `package.json` - they are Expo dependencies regardless, and nothing else imports them.
- `assets/images/welcome-notification.png` - deleted.
- `plugins/withNotificationLargeIcon.js` - deleted, and unregistered from `app.json`. It existed only to
  put that image in `res/drawable` and set the `expo.modules.notifications.large_notification_icon`
  meta-data for Android local notifications. `plugins/` is now empty; the small status-bar icon
  (`assets/images/notification-icon.png`, configured on `expo-notifications`) is untouched.

**`android/` regenerated.** The large-icon meta-data is baked into the manifest at prebuild, so
`npx expo prebuild --clean --platform android` was run (18 Oct 2026). Verified afterwards:
`expo.modules.notifications.large_notification_icon` is **gone** from
`android/app/src/main/AndroidManifest.xml` and `res/drawable/notification_large_icon.png` no longer
exists, while the small status-bar icon and channel meta-data
(`expo.modules.notifications.default_notification_icon` / `_color`, Firebase's equivalents, channel
`activity`) are intact. `android/app/google-services.json` was copied back from the project root by
`googleServicesFile` (identical checksum) and `android/app/debug.keystore` is byte-for-byte the same
file, so the debug SHA-1 that Google Sign-In depends on did not change. An **APK still has to be built
and installed** for any of this to reach a phone.

Prebuild repeats one pre-existing, unrelated warning: *"userInterfaceStyle: Install expo-system-ui in
your project to enable this feature"* - `app.json` sets `"userInterfaceStyle": "automatic"` but
`expo-system-ui` is not a dependency. Unchanged by this phase; left alone.

**Verified:** `npx tsc --noEmit` clean, `npm test` 78/78 pass, and `npx eslint` on the three touched files
reports the same single pre-existing `set-state-in-effect` error as before the change (an unrelated effect
in `app/(tabs)/index.tsx`). **Not verified on a device** - the two-notification bug and its fix were read
from the code; a fresh install on a phone should now show exactly one, with no picture.

### Phase 28 - UniLearn's library: Notes and PYQs from the Exclutch database (19 October 2026)

UniLearn opens on two cards - **Notes** and **PYQ's** - above the department chips. Each opens its own
screen (`/library/notes`, `/library/pyq`) where the documents can be filtered **by semester** and
**searched**. Both cards carry a moving icon.

**Where the documents come from.** A separate, pre-existing MongoDB database (`Exclutch`, collection
`notes`, 100 documents at the time of writing) that belongs to another project. The owner's instruction
was explicit: **read only, never write**. That rule is enforced in three places and should stay that way:

- `Backend/src/db/mongo.ts` - the only module in the API that talks to Mongo. Lazy connection (the first
  library request opens it, so a missing or unreachable Mongo never blocks startup), `retryWrites: false`,
  `readPreference: "secondaryPreferred"`, 8-second server selection so a mobile screen fails fast rather
  than hanging, closed on shutdown.
- `Backend/src/services/library.service.ts` - reads through `libraryCollection()` and calls nothing but
  `find`.
- `Backend/src/routes/library.routes.ts` - `GET /library` and nothing else. There is deliberately no POST:
  the app cannot add to that collection and must not look as though it could.

Credentials live in `EXCLUTCH_MONGODB_URI` (`.env`, not committed; `.env.example` documents it). Leave it
empty and the endpoint answers 503 and the app shows its honest empty state - no mock data, as always.

**Two things about that data shaped the design, and both are visible in the UI:**

1. **There is no semester field.** The collection has `title`, `content`, `subject`, `branch` and
   `college`, and nothing that names a semester. So a document's semester is read out of its text where
   the uploader wrote one ("PYQ Semester 3", "SEM 1 AND 2", "Sem-4.", "3rd semester", "semester 3-4" -
   ranges and pairs included, anything outside 1-8 dropped because it is a year, not a semester). About a
   third say one. The rest are **"Not labelled"** - its own chip, with its own count - and each card says
   "Semester not labelled" rather than being filed under a semester it may not belong to. A real semester
   field upstream would replace all of this; `readSemesters()` is the one function to delete that day.
2. **`document_type` is not normalised** - "notes", "Notes", "question_paper" and "Exam" all occur. It is
   matched case-insensitively (`notes?` -> Notes; `question_paper|exam|pyq|paper` -> PYQs), and a value
   that names neither is left out of both lists instead of being filed under a guess.

Because the semester is derived rather than stored it cannot be a Mongo filter: the kind and the search
term are (the server does that work), and the semester filter and paging run in process over at most
`MAX_SCAN = 600` rows, so a growing collection cannot turn one request into an unbounded read. Search is a
case-insensitive regex over title, content, subject and branch, with the user's text **escaped** - a
search for `.*` matches nothing, and there is a check for exactly that.

**The response carries counts.** `counts.total`, `counts.unlabelled` and `counts.bySemester` describe the
current kind and search *before* the semester filter, which is what the chips show ("All 62", "Sem 3 3",
"Not labelled 52"). An empty semester is visible and dimmed before it is tapped, instead of being
discovered by tapping it.

**App side.** `hooks/useLibrary.ts` (infinite query, 5-minute `staleTime` - study material changes by the
week, not the minute), `api.listLibrary()`, `queryKeys.libraryDocuments(kind, semester, q)` so each filter
keeps its own cached pages, types in `types/index.ts`, `components/LibraryShelfCards.tsx` (the two cards),
`components/AnimatedLibraryIcon.tsx` and the screen `app/library/[kind].tsx`. Search is debounced 350 ms,
so typing a subject is one request rather than ten. A tap opens the document's Drive preview or its stored
file URL; where the download link differs from the preview link a Download chip appears beside it.

**The animated icons** are one shared value each, driven on the UI thread, opacity and transform only -
nothing that could stutter the feed scrolling behind them. Notes: two sheets leaf out and back. PYQs: the
sheets only breathe and a question-mark badge taps up and settles. The two start half a beat apart, and
with **reduce motion** on neither moves.

**Two web-build bugs found and fixed while verifying** (both would have been wrong on a phone too):
the Download chip was a `Pressable` *inside* the card's `Pressable` (one button inside another - invalid
HTML on web, and it swallows the inner tap), now a sibling in the card's footer row; and the horizontal
semester-chip `ScrollView` was a flex child beside the list, so it was squeezed to a sliver - it now holds
its own height (`flexGrow: 0, flexShrink: 0`).

**Verified:** `npm run smoke:library` **42/42** - the semester derivation, the kind split, the counts, the
filters, the search (including the escaped `.*`), paging and a malformed cursor against the live Mongo;
then an API instance on :4310 and `GET /library` as a registered student: 401 without a token, the payload
the app expects, counts, `semester=3`, `semester=unlabelled`, search, 400 for a missing / unknown kind and
for semester 9, and 404 on a POST. Backend and app `tsc --noEmit` clean, app `npm test` 78/78. Walked in
the browser on the web build against the local API: the two cards on UniLearn, the Notes screen (62
documents, real titles from the collection), semester 3 (3 documents, all labelled Semester 3), a search
for "java" (3 hits, counts re-stated for the search), and the PYQ's screen (38 documents). **Not seen on a
phone yet** - no native build has run with this.

#### Phase 28a - A grid of cards, and the dead Supabase links (19 October 2026)

**Two to a row.** Both shelves lay their documents out as cards, two per row (`numColumns={2}`,
a 12 px gap in both directions), with the **Download button along the bottom of each card**. Cards in
a row stretch to the tallest, so the buttons line up. Each card is title (up to 3 lines, with the
verified tick), two lines of description, subject • branch, the semester line, then the button; the
body opens the document and the button downloads it. The loading placeholder is the same grid.

**What the Supabase links were.** 77 of the 100 documents are on Google Drive and open. The other 23
were uploaded through the Exclutch web app's newer path, which stored the file in a Supabase bucket
and kept only that public URL - **no `gapis_file_id`, no second copy, and no other document in the
collection shares their title**. That Supabase project is gone: `fmobttanewizydvdydco.supabase.co`
does not resolve at all (NXDOMAIN against 8.8.8.8, 19 Oct 2026). So there is **no correct file to open
for those 23** - the documents are still in the database, their files are not.

Handled honestly rather than hidden:

- `library.service.ts` has `RETIRED_FILE_HOSTS`, and a link on one of those hosts is not served:
  those documents arrive with `viewUrl: null` and `downloadUrl: null`.
- The card for one shows **"File unavailable"** in place of the Download button, has no open affordance
  and is not tappable. The title stays listed and searchable, because the title is real.
- They are **sorted to the end** of their shelf. Mongo orders newest first and those 23 *are* the
  newest, so before this the first screen of Notes was six unopenable cards in a row. Anything with a
  file now comes first, newest first within each group; the order inside each group is untouched.
- If the files are ever restored (the project returns, or they are re-uploaded and the document gets a
  new URL), delete the host from that one list - nothing else changes.

**The cards collapsed on a phone** (reported from a device, after the web build looked right).
The card body was `flex-1`, meaning "take the leftover height" - but a card's height comes from its
own content, and Yoga reads `flex: 1` as a **zero basis with no automatic minimum**, so the body
contributed nothing and each card shrank to its Download button. CSS saves this on the web
(`min-height: auto` is the content size), which is exactly why it looked fine there. The body now
keeps its content height and the card is `justify-between`, which is what pushes the button to the
bottom of the taller card in a row. **A layout rule worth remembering: never put `flex-1` on the
thing that is supposed to give a card its height.**

**An odd number of results no longer breaks the grid.** A card is `flex-1`, so the last one on a
row of its own stretched across the full width - which is what a one-result semester or a narrow
search looked like. The data is padded with empty cells instead, which take the leftover half and
draw nothing; checked with Sem 1 (one note) and Sem 3 (three).

**Verified:** `npm run smoke:library` 42/42 again, now including "no link points at the retired
storage", "every link that is served is absolute" and a document with no file keeping both links null.
`tsc --noEmit` clean on both sides, app `npm test` 78/78, eslint clean on the touched files. Walked in
the browser on the web build: the Notes grid (Drive documents with Download buttons first, the 23
"File unavailable" ones last, "That is everything here for now" at the end) and the PYQ's grid at phone
width. **Still not seen on a phone.**

### Phase 29 - The library gains departments, courses and members' own uploads (19 October 2026)

Three things, all in UniLearn's library:

**1. Filter by department and course, as well as semester.** Semester stays on the chips above
the list - it is the one people change constantly - and department / course live in a sheet behind
the filter button, because they are set once. Every filter is applied by the server, and each
carries its real count, including a "Not labelled" option.

The archive has **no department field** either (only free text in `branch`: "B.Tech. CSE DSAI",
"cs", "Other", ""), so `lib/academics.ts` reads that text against the university's **real**
departments and branches - the same catalogue registration uses, read from Postgres and cached for
ten minutes. A course matches only when every token of its short name appears ("B.Tech. CSE DSAI"
-> CSE_DSAI; "B.Tech. CSE Others" keeps Engineering and no course), and a short alias list covers
text that names a department and nothing else ("cs" -> Engineering). Anything else stays unlabelled
rather than being guessed into the wrong department. An uploaded document carries what its uploader
picked, so none of this guessing applies to it.

**2. Members can upload a notes or PYQ PDF.** The file goes **straight from the phone to Google
Drive** - the API never touches the bytes:

- `POST /library/uploads/ticket` asks Drive for a **resumable upload session** (one file, short
  lived) inside the project's folder, as the one Google account that owns it.
- The app sends the PDF to that session with `expo-file-system`'s `File.pickFileAsync` +
  `file.upload` (SDK 57 has both, so **no new native module** and no rebuild for the picker), with
  a progress bar.
- `POST /library/uploads` then says which file id it was. The server asks Drive what actually
  arrived - right folder, a PDF, inside the size limit - shares it with "anyone with the link",
  and only then writes the row. A file that fails those checks is deleted again, so nothing is
  left orphaned, and a member cannot attach somebody else's Drive file id to a note.

The row lives in **this project's own Mongo cluster** (`LIBRARY_MONGODB_URI`, database
`UniConnect`, collection `library_uploads`). Exclutch is still read-only and is never written to;
`db/mongo.ts` now holds the two connections apart, with `retryWrites: false` and a secondary read
preference on the archive side. Uploading needs a **verified** university address, like posting.

**3. Verification is by other members.** An upload is visible to everyone the moment it lands,
**without** the tick - the uploader's own word is not evidence. Any other signed-in member can
vouch for it with one tap, the first who does marks it verified, vouching twice changes nothing,
and the uploader is refused by the service (403), not merely hidden from the button. The card says
who shared it and where its tick stands. An uploader (or an admin) can take their own document
down, which deletes the PDF from Drive as well.

**Configuration.** New: `LIBRARY_MONGODB_URI`, `LIBRARY_MONGODB_DB`, `LIBRARY_UPLOADS_COLLECTION`,
`LIBRARY_UPLOAD_MAX_BYTES` (25 MB), `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`,
`GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`. The Mongo URI and the folder id are set;
**the three Google OAuth values are not**, so `GET /library/meta` reports `uploadsEnabled: false`
and the app hides the Upload button entirely rather than offering something this deployment cannot
do. `npm run drive:auth` mints the refresh token - see the comment at the top of
`scripts/drive-auth.mjs` for the four Google Cloud steps that come first.

**Filter counts are facets.** Each filter's numbers leave that filter out and apply the others,
so with Engineering / CSE DSAI chosen the semester chips say "All 32, Sem 3 1" rather than the
whole shelf's 62 - which is what they did at first, and it contradicted the list right under them
(caught on the emulator, not in a test).

**Verified:** `npm run smoke:library` **68/68**, which now also covers the department mapping
("B.Tech. CSE DSAI" -> Engineering / CSE DSAI, "cs" -> Engineering, "Other" -> unlabelled),
department and course filtering over HTTP, a 400 for a department that is not an id, the honest 503
when Drive is unconfigured, and the whole verify flow with two real accounts: the uploader cannot
verify their own (403), another member can, twice changes nothing, the tick then shows, a stranger
cannot remove it, the uploader can, and a removed upload never appears again. Backend and app
`tsc --noEmit` clean, app `npm test` 78/78, eslint clean on the new files.

**Seen running on an Android emulator** (Pixel_9a, API 36, `npx expo run:android` against the local
API on `10.0.2.2:4000`) - the first time any of this library work has run on Android rather than in
the web build. The grid renders properly there (phase 28a's collapse is gone), the filter sheet
shows Department with counts (ENGG 57, Not labelled 5) and then Course (CSE CORE 17, CSE DSAI 32),
applying Engineering / CSE DSAI narrows the list to 32 and re-counts the semester chips, and the
Upload button is correctly absent while Drive is unconfigured. The emulator had an older build of
`com.sanskar0810.uniconnect` installed with a different signature; it was uninstalled so the debug
APK could go on.

**Then Drive was configured and the whole thing was walked on the emulator (19 Oct 2026).** An
OAuth client of the project's own (`uniconnect-510520`, a **Web** client) now backs the uploads;
because its registered redirects are all remote, `drive:auth` grew a two-step mode - `--url` prints
the authorization link, `--code` exchanges what the browser hands back - so a client that cannot
redirect to localhost still works. The consent screen refused the first attempt (**Error 403:
access_denied**) until the account was added under **Test users**.

On the emulator, as a signed-in member: the **+** appears on both shelves once the server reports
`uploadsEnabled`, Share notes picks a PDF with the system picker (`File.pickFileAsync`), the title
fills itself from the file name, and sharing it put the card at the top of Notes - "Shared by you •
not verified", no tick, counts 62 -> 63 and Sem 3 3 -> 4. **A member can now remove their own
upload**: a bin beside Download on their own card, behind a confirm, which deletes the row and the
PDF from Drive. Used it on the test upload; the shelf went back to 62 and the folder is empty again
(`files this server can see in the uploads folder: 0` - and `drive.file` means it can only ever see
what it created itself).

**Still to check:** a **second** account verifying someone else's upload on a device (the rules are
covered by smoke:library, not by hand), and whether the OAuth consent screen is in Production - a
refresh token issued while it is in **Testing expires after seven days**, which would stop uploading
without any code changing.

### Phase 30 - A document opens in a sheet: details, star ratings, download, share (19 October 2026)

Tapping a card on either shelf used to open the PDF straight away, which left nowhere to put
anything a card has no room for. A tap now slides up **the document's own sheet** - the subject,
the semester, who shared it, when, how many have vouched for it - with three things to do:
**rate it 1-5**, **Download**, and **Share**. The same sheet is what a shared link opens, which is
why the actions live in `components/LibraryDocumentSheet.tsx` and not in the shelf: it has to work
with nothing behind it.

**Ratings are rows in Postgres, not in Mongo.** Neither half of the library could hold them: the
Exclutch archive is another project's database and read-only by instruction, and our own uploads
cluster is a separate Mongo that an outage can take away (it was unreachable the morning this was
built). `library_ratings` is keyed by `(source, documentId, userId)`, so both halves live in one
table, one query rates a whole shelf, and "one rating per member per document" is a primary key
rather than a rule the code has to remember. Rating again **replaces** your own star instead of
adding another. 1-5 is a CHECK constraint as well as a Zod schema. You cannot rate your own
upload, the same rule the tick follows. An average is **null until somebody rates it**, never 0 -
"nobody has said" and "scored zero" are different things, and the sheet says the first one.

New endpoints: `GET /library/documents/:source/:id` (one document, which is also what a link
resolves to) and `PUT /library/documents/:source/:id/rating`. The listing carries each document's
rating already, read for the **page being returned** rather than for the 600 rows scanned to build
it, and a rating lookup that fails leaves the stars empty instead of failing the shelf.

**Sharing is an https link, because WhatsApp only linkifies https.** `PUBLIC_BASE_URL` gives
`<origin>/l/<source>/<id>`; the server serves that path itself (`routes/share.routes.ts`, outside
the API prefix and unauthenticated) as a small page that hands straight off to
`uniconnect://library/doc/<source>/<id>` and otherwise offers the store. The page **never looks the
document up** - no title is readable without signing in, nothing public depends on either Mongo
cluster, and a crawler cannot walk the library through these URLs. Helmet's CSP would have blocked
its inline style and script, so that one response carries its own nonce-based policy rather than
loosening the policy everywhere. With `PUBLIC_BASE_URL` unset, Share falls back to a
`uniconnect://` link that works only for somebody who already has the app.

Set **`ANDROID_CERT_FINGERPRINTS`** and **`IOS_APP_ID`** and the link skips the browser entirely:
the server then serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`,
and `app.json` already claims `https://uniconnect-production-7bc7.up.railway.app/l/*` through
`android.intentFilters` (`autoVerify`) and `ios.associatedDomains`. Unconfigured, those two files
are a 404 on purpose - a file claiming a link it cannot prove is worse than no file. The iOS one is
fetched at install, so **changing it later needs a new build**; the path claim is the generous
`/l/*` for that reason.

In the app, `app/library/doc/[source]/[id].tsx` is the landing route - transparent, holding only
the sheet, so a link slides the document up over the app. **No `Linking` listener anywhere**:
expo-router maps the URL onto that file from the path alone (checked against the SDK 57 docs).
What it does *not* do is survive the auth gate - `app/_layout.tsx` sent a signed-out visitor to
Welcome and dropped where they were going - so the pending path is now remembered and resumed
after sign-in. Closing is two steps, the sheet sliding down and only then the screen leaving;
navigating on the tap unmounted it mid-slide.

The shelf keeps the **identity** of the open card, not a copy of it: rating re-writes the cached
page, and a snapshot taken on tap would have gone on showing the old stars. The rating mutation
**patches** the cached shelves rather than invalidating them, so the grid does not reorder under
the reader's thumb. A card with no file is now tappable too - the title and the ratings are still
worth reading, and the sheet says plainly there is nothing to open.

Verified: `npm run smoke:library-rating` (new, 14/14 - it needs only Exclutch and Postgres, so
ratings stay testable while our uploads cluster is down), both `tsc --noEmit` clean, `expo lint`
introducing no new findings, and `expo export --platform android` bundling. The share page, the
404s and both well-known files were exercised with curl against a running server. **Not yet seen on
a device:** the sheet itself, and a real link tapped in WhatsApp - which needs `PUBLIC_BASE_URL`
set on Railway, and the two fingerprints for the no-browser path.

### Phase 31 - A dead-code and hardcoded-value audit (19 October 2026)

An audit for code nothing reaches and values written into source that should not be. Nothing
here changes behaviour: it removes files, functions and packages that no entry point can reach,
on branch `dead-code-audit`, one category per commit so any of it can be reverted on its own.

**Removed** (5 commits, 22 files, ~880 lines of source and 573 KB of assets):

| Commit | What | Why it was dead |
|---|---|---|
| `724bf56` | 9 files, 182 lines - `Themed.tsx`, `StyledText.tsx`, `useColorScheme{,.web}`, `useClientOnlyValue{,.web}`, `constants/Colors.ts`, `constants/theme.ts`, `ExternalLink.tsx` | `create-expo-app`'s theming layer, replaced by `theme/tokens.ts` + `useTheme()` in phase 12. `constants/theme.ts` said it was "kept so existing imports keep working" - there were none left. Every `ExternalLink` in the app is the lucide icon, which is what made the component look alive |
| `fc65939` | 8 files, 670 lines - `components/ui/`: `alert-dialog`, `avatar`, `dialog`, `tabs`, `toggle`, `toggle-group`, and the two only they reached (`icon`, `native-only-animated-view`) | Came across from the react-native-reusables registry and never rendered. A closed subgraph: nothing outside it imports any of it. The app's dialogs are `Sheet` + `lib/confirm.ts`, its avatar is `components/Avatar.tsx`. Re-fetchable from the registry in one command |
| `2d41738` | 5 assets, 573 KB - `SpaceMono-Regular.ttf`, `icon.png`, `android-icon-{background,foreground,monochrome}.png` | First-scaffold leftovers. No `require()`, and `app.json` names `UniConnectIcon.png` and the `uniconnect-icon-*` set instead. SpaceMono was never loaded at all - no `useFonts`, and the expo-font plugin lists only the five Inter weights |
| `a5e03a8` | 3 functions, 23 lines - `SectionHeaderSkeleton` (`PostSkeletons.tsx`), `sectionLabel` (`lib/format.ts`), `connectedUserCount` (`realtime/hub.ts`) | No caller, no re-export, no string lookup in either codebase. The one orphaned style and type import went with them |
| `d7a043c` | 7 dependencies - `@rn-primitives/{alert-dialog,avatar,dialog,tabs,toggle,toggle-group}`, `@types/bcryptjs` | The six were imported only by the files removed in `fc65939`. `bcryptjs` 3.x ships its own `index.d.ts`, so `@types/bcryptjs` only shadowed it. `openSourceLicenses.ts` regenerated per section 13 - 51 direct packages, down from 57 |

**Verified before and after**, identical or better: `tsc --noEmit` clean in Backend, the mobile app
and both admin configs; `npm run build` clean in Backend; **78/78** app tests; `expo export
--platform web` bundling and emitting all 30 routes; `expo lint` **34 problems, down from 35** (the
one that went was inside a deleted file - no new findings). Admin tests **45/46**, the same single
pre-existing failure as before (`the public endpoints need no session, and health is open`).

**Verified on a native Android build (20 October 2026).** The web bundle cannot prove a dependency
removal, because autolinking and the native compile are what actually consume those packages. So
`android/` was regenerated from scratch (`expo prebuild -p android --clean`, which is safe -
`android/` is gitignored and prebuild-generated) and compiled:

- `./gradlew assembleDebug` - **BUILD SUCCESSFUL in 11m 22s**, 523 tasks, all four ABIs, CMake and
  the JNI layer included. This is the real test of `d7a043c`.
- Installed and launched on a `Pixel_9a` emulator, **Android 17 / x86_64 / 16 KB pages**. Metro over
  `adb reverse`, `Running "main"` with `fabric: true` (New Architecture).
- **Zero fatal exceptions in the whole session** (`logcat | grep -c "FATAL EXCEPTION|Fatal signal"`
  = 0). No unresolved module, no `Invariant Violation`, no missing TurboModule.
- Walked the surfaces the removals touched, signed in against the live API: Home / UniLearn with
  the phase 28-30 shelf cards; the **filter Sheet** opens and dims (the test that mattered for
  dropping `ui/dialog` + `ui/alert-dialog` - the app's sheets are `Sheet` + `lib/confirm.ts`);
  **Profile** with a Cloudinary photo, admin badge and connection count (the test for dropping
  `ui/avatar` - the app uses `components/Avatar.tsx`); **Settings -> Appearance -> Dark** swapping
  every token with no error (the test for deleting `constants/Colors.ts` and `constants/theme.ts`);
  the **Notes** shelf with its skeletons in dark. Deep links `uniconnect://settings` and
  `uniconnect://library/notes` both resolved.

So phases 724bf56-d7a043c are now verified natively, not just by `tsc` and a web bundle.

**Still NOT verified:** the backend smoke suites. They write accounts into the live Supabase
database, and phase 25's `20261018000000_avatar_preset` is still unapplied, so a failure could not
be told apart from that. `npm run db:doctor` is OK on both URLs. The only backend change is one
unused function and a redundant `@types` package, and `npm run build` is clean. iOS is untouched
and unbuildable here, as section 3 already says.

**Two findings the native build turned up** (both pre-existing, neither caused by the audit):

- **`expo-system-ui` and `expo-updates` are not installed at all.** Not merely absent from
  `package.json` - absent from `node_modules`. Prebuild says so out loud: *"android:
  userInterfaceStyle: Install expo-system-ui in your project to enable this feature."* So
  `app.json`'s `userInterfaceStyle: "automatic"` and its `expo-updates` block are **inert**, and
  have been. **This does not break the app's own dark mode**, which was checked afterwards:
  Appearance -> System follows the emulator's light / dark setting correctly and survives a
  force-stop, because `theme/ThemeProvider.tsx` reads nativewind's `useColorScheme` (React Native's
  `Appearance` API), not the native config. So what is inert is the *native* window styling and
  over-the-air updates - still worth fixing, but not the emergency it first looked like.
- **`expo-blur` was compiled into every build.** `expo-modules-autolinking search -p android`
  listed it among the linked Expo modules even though no source file imports it. **Fixed the same
  day in `abc53c0`** - see the follow-up below.

Also seen, unrelated to the audit: an **error toast with no text** sits over the floating tab bar
and **swallows taps on it** until dismissed (reproduced with the admin server on :4100 down - the
app logs `fetch failed` and shows an empty toast). Worth a look in `lib/toast.ts`.

**Follow-up the same day: `expo-blur`, `expo-symbols`, `expo-status-bar` removed (`abc53c0`).**
Item 2 below was "five mobile dependencies with no source usage, not removed because a web bundle
cannot clear a native module". With the emulator and the Android pipeline now set up, three of the
five were cleared properly:

- Re-checked first: no import in any source file, no config plugin, no `app.json` key. The only
  `StatusBar` in the app is React Native's own in `app/_layout.tsx` - which is exactly what made
  `expo-status-bar` look alive to grep.
- `expo-modules-autolinking search -p android` no longer lists any of the three, and
  `unzip -l app-debug.apk | grep -iE 'blur|symbol|statusbar'` finds nothing. `expo-blur` is no
  longer compiled in.
- **`expo-symbols` stays in `node_modules`** as a transitive dependency of `expo-router@57.0.17`.
  That is correct and was the point: it was wrong as a *direct* dependency, not wrong to exist.
- `gradlew assembleDebug` **BUILD SUCCESSFUL in 9m 7s** (523 tasks, four ABIs), installed and run on
  the emulator, zero fatal exceptions, no unresolved module. Feed, Settings and a theme change all
  walked. `tsc` clean, 78/78, eslint still 34, `expo export --platform web` emits 39 static routes.
- The debug APK is **40 KB** smaller, which at 253 MB is a rounding error. The gain is one fewer
  native module to link, license and audit - not bytes. `openSourceLicenses.ts` regenerated: **48**
  direct packages, down from 51 (and 57 before the audit).

The other two in item 2 stay: `@expo/vector-icons` and `postcss` were not part of this change.

**Left alone deliberately - these look dead and are not:**

- `clearDismissedBanners` (`lib/dismissedBanners.ts`), `clearAcademicCache` (`src/lib/academics.ts`) -
  both carry a comment saying they are waiting for a control / route that does not exist yet.
- `TEAM_FULL_DELETE_AFTER_MS`, `EXPIRY_WARNING_LEAD_MS` (`src/config/expiry.ts`) - read by nothing
  in TypeScript on purpose: they mirror the `post_participants_count` trigger and the file says to
  change both together.
- `IOS_BUNDLE_ID` (`src/config/env.ts:143`) - declared, never read, but it belongs to phase 30's
  shared links, which section 3 still lists as not exercised end to end.
- `babel.config.js`, `metro.config.js`, `scripts/generate-licenses.js` - knip calls all three
  unused files; they are framework convention and a documented tool.
- `@expo-google-fonts/inter` - knip calls it an unused dependency; `app.json` loads five weights
  from inside it by path.
- Everything exported from `components/ui/` that the app does not consume but a kept primitive
  defines (`CardFooter`, `buttonVariants`, `badgeVariants`, ...) - registry surface, not dead code.
- `UniConnect_Admin/` entirely - see below.

**Pending the owner's decision** (nothing done, nothing removed):

1. **`JWT_REFRESH_SECRET` is required and never read.** `src/config/env.ts:19` demands at least 32
   characters or the process exits, but no module reads it: refresh tokens are opaque and SHA-256
   hashed (`lib/jwt.ts`), not JWTs. Dropping it would relax a start-up check that currently catches
   a half-filled `.env`, so it is a behaviour change at boot either way - your call. It is also in
   `.env.example` and section 9.
2. **Two mobile dependencies still have no source usage** - `@expo/vector-icons` and `postcss`.
   (`expo-blur`, `expo-symbols` and `expo-status-bar` were the other three and are now gone - see
   the follow-up above.) Both are plausible transitive requirements rather than dead weight:
   `postcss` is a Tailwind peer, and `@expo/vector-icons` ships with Expo. Removing them from
   `package.json` would be cosmetic at best and is not obviously safe, so they are left for you.
3. **Two dependencies are configured but not installed** - `app.json` configures `expo-updates` and
   `expo-system-ui`; neither is in `package.json` **or `node_modules`**, so both features are inert
   and prebuild warns about one of them. Installing them changes behaviour (dark mode would start
   following the system at the native layer), so it is a decision, not a cleanup.
4. **`ADMIN_EMAILS` is hardcoded in two places** - `Backend/src/config/admin.ts:9` and
   `SRM_SocialNetwork/constants/admin.ts:6`, the same address in both. Intentional per phase 13,
   but the duplication means client and server can drift. Not made an env var, because the mobile
   half would have to become `EXPO_PUBLIC_*` and ship in the bundle regardless.
5. **`UniConnect_Admin/` is untracked** (`?? UniConnect_Admin/` - it has never been committed), so
   no removal there could be reverted. Audited, nothing touched. knip finds 7 unused files
   (`client/src/components/capitalio/{icons,logo}.tsx` plus 5 registry `ui/` components) and 3
   unused dependencies (`@base-ui/react`, `clsx`, `tailwind-merge`). Commit the folder first and
   this is a 20-minute job.

**Clean, for the record:** no hardcoded secrets, API keys, tokens or passwords anywhere in
non-test source. No `TODO`, `FIXME`, `XXX` or `HACK` in either codebase. No commented-out code. No
mock, placeholder or lorem data (the phase-8 rule holds). Every `console.log` is a logger
implementation, the console email provider, or the `__DEV__`-gated admin-content log from phase 21.
Every backend script and every test file has a live caller - no orphans.

### Phase 32 - Share moves to the thumb, your uploads get a home, an admin gets the bin (20 October 2026)

Three changes asked for by the owner, on branch `dead-code-audit`.

**1. The library's "+" moved from the top-right corner to the bottom centre** (`app/library/[kind].tsx`),
the same circle as Home's tab bar - 62px, the navbar fill, the brand "+". The top-right corner is the
hardest part of a tall phone to reach one-handed, and the one thing you can add on a screen should sit
in the same place everywhere. It floats over the list rather than sitting in the layout (section 13:
nothing above a scrolling list may change height while it scrolls), and the list's bottom padding grew
to clear it. It still only appears when the server has Drive credentials.

**2. "Your posts" became a two-way switch, with "Your uploads" beside it** (`app/(tabs)/profile.tsx`).
There was previously no way to find your own uploads again, or take one down, without hunting the
shelf for them. New `GET /library/uploads/mine` returns both kinds, newest first. The counts sit on
the chips, but only once the list has arrived - while it loads, or if the uploads store is unreachable,
a "0" would be a claim we cannot make, so no number is shown. Posts and uploads are different shapes
from different services, so the list takes a tagged row and `getItemType` keeps a post's cell from
being recycled into an upload's. Tapping an upload opens the same `LibraryDocumentSheet` the shelf
opens.

**3. An admin can remove any member's upload.** `removeUpload()` has in fact allowed this since phase
29 - what was missing was any way for the app to know, so it drew the bin from `isMine` and an admin
saw nothing. Documents now carry **`canRemove`** (your own, or anyone's for an admin) and the bin
follows that, so the button and the server's rule cannot disagree. The confirmation names what is
happening: removing somebody else's work as an admin is a different act from withdrawing your own.

> **The Exclutch archive cannot be deleted from, by an admin or anybody.** `canRemove` is **always
> false** for an archived document. That collection is another project's database and read-only by
> instruction (section 11, phase 28), so there is no delete for the server to perform - a bin there
> would be a button that is always refused. "Admin can delete Notes and PYQs" therefore means
> **members' uploads**, which is everything this app owns. Removing one of the 100 archived documents
> is upstream work, not an app change.

**One thing found while testing and fixed.** `listMyUploads` first let a cluster failure out as a raw
500. It now answers **503** with "Your uploads are unreachable right now", because telling somebody
who has shared ten papers that they have shared none invites them to upload all ten again. The shelf
already answers this way when every source it asked is down, so the app has one error to handle
rather than two.

**Verified** on a Pixel_9a emulator (Android 17, x86_64), signed in as the admin account against the
live local API:

- The "+" is gone from the header and draws as the bottom-centre circle; 62 archived Notes load
  behind it and **none shows a bin**, which is `canRemove: false` for the archive doing its job.
- The profile switch, both ways, with the count correctly withheld while unknown.
- `GET /library/uploads/mine` reached and answering - the screen shows "Something broke / Your uploads
  are unreachable right now. Try again shortly." with a working **Try again**, which is the new 503.
- `gradlew assembleDebug` **BUILD SUCCESSFUL** (incremental, 1m 4s - nothing native changed), zero
  fatal exceptions. `tsc --noEmit` clean in both projects, `npm run build` clean in Backend, 78/78 app
  tests, eslint still 34 problems.

**NOT verified, and why:** the **uploads Mongo cluster is refusing TLS** (`tlsv1 alert internal error`,
SSL alert 80). Diagnosed properly afterwards - see "Why the uploads cluster is unreachable" below.
So there are no member uploads in existence
right now, and neither **"Your uploads" with actual rows** nor **an admin removing somebody else's
upload** could be exercised end to end. Both paths type-check, the server rule they rely on is phase
29's and unchanged, and the archive half of `canRemove` was confirmed on screen - but the happy path
needs that cluster back. `npm run smoke:library` needs it too and was not run for the same reason;
`smoke:library-rating` only needs Exclutch and Postgres.

#### Why the uploads cluster is unreachable (diagnosed 20 October 2026)

`LIBRARY_MONGODB_URI` points at the Atlas cluster `cluster0.w06qnnn.mongodb.net`; `EXCLUTCH_MONGODB_URI`
points at `cluster0.ullyfub.mongodb.net`. **Same driver, same Node, same process, one works and one
does not**, which rules out the usual suspects before any testing: it is not the driver, not Node's
OpenSSL, not the URI format, and not our code.

What the probing showed:

| Check | Exclutch (works) | UniConnect uploads (fails) |
|---|---|---|
| SRV + TXT records | 3 hosts, `replicaSet=atlas-8tdqpa-shard-0` | 3 hosts, `replicaSet=atlas-8as27f-shard-0` - **DNS is fine** |
| TCP to :27017 | connects, 26 ms | **connects, 53 ms** - nothing is blocked |
| TLS handshake | OK, TLSv1.3, cert `*.ullyfub.mongodb.net` | **alert 80 `internal_error`, all three nodes** |
| TLS with SNI omitted / bogus / forced TLSv1.2 | - | **identical alert 80 every time** |

The control is what settles it: on the **working** cluster, presenting a *bogus* SNI
(`bogus.mongodb.net`) produces **the same alert 80**. So on Atlas's shared-tier proxy, alert 80 means
exactly *"the name you presented does not map to a cluster I can route to"*. The uploads cluster
returns that for **its own correct hostname**.

**Conclusion: Atlas has no running cluster behind that name - it is paused or deleted.** TCP
succeeding in 53 ms proves the network path, the firewall and the port are all fine, and that the
failure happens before authentication is ever attempted, so credentials and the IP allowlist are not
what is being tested here either. Nothing in this repository can fix it; no code change will help.

**What to do:** open Atlas, find the project that owns `cluster0` (`w06qnnn`), and look at it.
- Listed as **Paused** -> Resume. Data comes back intact; M0 free clusters auto-pause after 60 days
  idle, which fits a cluster that has had one upload walked through it since phase 29.
- **Not listed at all** -> it was deleted, and the uploads are gone with it. Re-create it, put the new
  URI in `LIBRARY_MONGODB_URI`, and note that phase 29's one test upload will need redoing.
- While there, confirm **Network Access** still allows this machine (or `0.0.0.0/0` in development).
  That is not what is failing now, but it is the next thing that would.

Until then the app behaves correctly: `GET /library/uploads/mine` answers 503 and the profile says
"Your uploads are unreachable right now" with a Try again, rather than claiming you have shared
nothing. The shelves keep working, because Exclutch is a separate cluster and is healthy.

#### Resolved: the cluster came back (20 October 2026, later)

`cluster0.w06qnnn` now completes the TLS handshake on all three nodes with a valid
`*.w06qnnn.mongodb.net` certificate, so it was **paused, not deleted** - the diagnosis above held,
and resuming it in Atlas was the whole fix. No code changed.

What that lets us confirm, rebuilt and re-run on the emulator (`gradlew assembleDebug` SUCCESSFUL,
1m 7s; zero fatal exceptions):

- `GET /library/uploads/mine` answers **200** with an empty list, and "Your uploads" shows **0** with
  the real empty state - *"You have not shared anything yet / Notes and past papers you share with
  UniLearn's library show up here."* So the happy path works; the 503 seen earlier was the outage
  being reported correctly, not a bug.
- The Notes shelf still loads its 62 archived documents with the Share button bottom-centre and **no
  bin on any of them**, which is `canRemove: false` for the read-only archive.

**Still not exercised:** an **admin removing a member's upload**. The uploads collection currently
holds **zero** rows, so there is nothing to remove. That needs one real upload through the Share
flow (Drive credentials are set), and then the bin checked from the admin account against somebody
else's document. `npm run smoke:library` also needs both clusters and is now runnable again - it has
not been run since the cluster returned.

**Also seen, unrelated:** an **error toast with no text** sits over the floating tab bar and swallows
taps on it until dismissed (reproducible with the admin server on :4100 down - the app logs
`fetch failed` and raises an empty toast). It made every navigation during this session harder than it
should have been. Worth a look in `lib/toast.ts`.

### Phase 33 - Progressive Web App (PWA): Desktop & Mobile Browser Installability (25 October 2026)

Converts the existing UniConnect React Native and Expo Router application into an installable Progressive Web App (PWA) available across desktop and mobile browsers, under strict zero-regression rules protecting native Android/iOS targets and production configurations.

**1. Architecture & Expo Web output mode:**
- Preserved existing `output: "static"` and Metro bundler configuration (`"bundler": "metro"`).
- Exploited Expo Router's native `+html.tsx` mechanism (`app/+html.tsx`) to supply the root HTML document structure during SSG export for all 39 static routes without touching or duplicating route code.
- Injected PWA metadata: theme color `#AD0020`, background color `#FFFFFF`, standalone display mode, application title, iOS web app capability tags, manifest link, apple touch icons, and `<ScrollViewStyleReset />` for full-screen layout parity.

**2. Web App Manifest & App Identity:**
- Created `public/manifest.json`:
  - `name`: "UniConnect"
  - `short_name`: "UniConnect"
  - `description`: "Your university community, all in one place."
  - `theme_color`: "#AD0020", `background_color`: "#FFFFFF"
  - `display`: "standalone", `orientation`: "any"
  - `start_url`: "/", `scope`: "/"
- Enriched `app.json`'s `expo.web` with identical metadata while strictly keeping all native iOS bundle identifiers, Android package names, permissions, intent filters, deep links, and EAS configuration unchanged.

**3. High-Resolution Icon Assets:**
- Generated pixel-perfect standard and maskable PNG icons directly from the canonical `assets/images/UniConnectIcon.png` (724×724 source) using `@expo/image-utils`:
  - `public/icons/icon-192.png` (192×192 standard icon, purpose: "any")
  - `public/icons/icon-512.png` (512×512 standard icon, purpose: "any")
  - `public/icons/icon-maskable-192.png` (192×192 maskable icon with safe-zone margin)
  - `public/icons/icon-maskable-512.png` (512×512 maskable icon with safe-zone margin)
  - `public/icons/apple-touch-icon.png` (180×180 for iOS Safari)
- Added reusable build script: `scripts/generate-pwa-icons.mjs`.

**4. Production-Ready Service Worker (`public/sw.js`) & Offline Fallback (`public/offline.html`):**
- Implemented a safe, versioned caching strategy (`uniconnect-pwa-v1`):
  - **Navigation (`mode: 'navigate'`):** Network-first. Never breaks online navigation or serves stale HTML bundles while online. Falls back to `/offline.html` only when the network is unreachable.
  - **Immutable Assets (`/_expo/static/*`, `/icons/*`, `/assets/*`):** Cache-first with network fallback.
  - **Other Static Assets (`/manifest.json`, `/favicon.ico`):** Network-first with cache fallback.
- Strict non-interception safety rules:
  - Intercepts only `GET` requests; `POST`, `PUT`, `PATCH`, `DELETE` are never handled by the cache.
  - Same-origin only: ignores all cross-origin requests (Railway API backend, Cloudinary, Google Drive, Firebase).
  - Explicitly bypasses `/api/*`, `/auth*`, `/otp*`, `/token*`, and `/session*` requests.
  - Cache cleanup deletes obsolete versions on activate; `clients.claim()` ensures instant activation.
- `public/offline.html`: Self-contained, responsive offline fallback page respecting the `#AD0020` brand theme and system dark mode.

**5. Hosting & Deployment Configuration (`vercel.json`):**
- Prepared clean Vercel static hosting configuration:
  - Cache-Control on `/sw.js`: `public, max-age=0, must-revalidate` (guarantees prompt service-worker lifecycle updates).
  - Cache-Control on static hashed assets: `public, max-age=31536000, immutable`.
  - Clean client-side SPA rewrites to `/index.html` avoiding collisions with static routes or public assets.

**Verification:**
- `npx expo export --platform web`: **BUILD SUCCESSFUL** (exit code 0), emitting 39 static HTML routes and exporting all public assets to `dist/`.
- Local production preview test on port 5055: Verified HTTP 200 responses with exact MIME types for `/`, `/manifest.json`, `/sw.js`, `/offline.html`, and all icons.
- `npm test`: **78/78 tests pass**.
- `npx tsc --noEmit`: Clean (0 errors).
- Zero changes pushed or committed to git; all changes reviewed via `git diff`.

## 5. Backend file inventory

`C:\Projects\AppDev\oxiq\Backend\` — ~3,078 lines excluding generated code.

### Entry and wiring

| File | Lines | Purpose |
|---|---|---|
| `src/index.ts` | 37 | Boot: connect DB, listen, SIGINT/SIGTERM graceful shutdown |
| `src/app.ts` | 69 | Express app: helmet, CORS, JSON body limit, request id, morgan, global rate limit, `/health`, mounts the API router, 404 + error handlers **last** |
| `src/routes/index.ts` | ~20 | Mounts `/auth`, `/posts`, `/comments`, `/universities`, `/meta`, `/users/me`, `/users`, `/conversations`, `/message-requests`, `/notifications` |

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
| `src/services/verification.service.ts` | ~105 | **`resolveVerification()` — the single authority on whether an email means verified membership**, and `requireSupportedDomain()`, which rejects any other domain. Both the OTP path and the Google path call it |
| `src/services/post.service.ts` | ~430 | `visibleTo()` (the one visibility rule), ranked/latest keyset feed with type/category filters and batched viewer state, typed post creation (options, quiz key, announcement fan-out in one transaction), likes, upranks, poll votes, quiz answers, flat comments |
| `src/services/notification.service.ts` | ~95 | Activity list (keyset), unread count, mark read; `scope` legacy / all (phase 16) |
| `src/services/connection.service.ts` | ~420 | Connections: send / auto-accept / accept / reject (cooldown) / cancel / remove, capped counts, mutuals (phase 16) |
| `src/services/expiry.service.ts` | ~150 | The post-expiry sweeper: warn, remove, notify - row-claimed, idempotent (phase 16) |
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
| `src/routes/post.routes.ts` | ~175 | Feed, typed create, like/uprank (PUT/DELETE), vote, answer, comments. `postRouter.use(requireAuth)` guards the whole router |
| `src/routes/notification.routes.ts` | ~50 | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/read` (+ `scope`) |
| `src/routes/connection.routes.ts` | ~90 | `/connections` (phase 16) |
| `src/routes/university.routes.ts` | ~65 | Public `/universities`, `/universities/:id/departments` (with branches, in form order), `/meta/categories`, `/meta/post-types` |
| `src/routes/chat.routes.ts` | ~220 | `/users` (search, profile), `/conversations` (inbox, groups, messages, read, members), `/message-requests` |

### Chat and realtime

| File | Purpose |
|---|---|
| `src/services/chat.service.ts` | Conversations, messages, read markers, groups. Membership-checked; non-members get 404 |
| `src/services/messageRequest.service.ts` | Request create/list/accept/reject, race-safe, 7-day re-ask cooldown |
| `src/services/user.service.ts` | People search and profile + relationship state |
| `src/realtime/hub.ts` | userId -> open sockets; `publish()` fan-out after a write commits |
| `src/realtime/server.ts` | WebSocket server at `/api/v1/realtime`, token auth, expiry close (4001), heartbeat |
| `src/schemas/chat.schema.ts` | Zod schemas for all chat routes |

### Profiles and photos

| File | Purpose |
|---|---|
| `src/services/profile.service.ts` | Save own profile: role must match verification, role locked after setup, department must be the user's university's, photo confirmed before the row is written |
| `src/lib/cloudinary.ts` | Request signing, upload tickets, Admin-API confirmation of uploads, destroy |
| `src/routes/profile.routes.ts` | `POST /users/me/photo-upload`, `PUT /users/me/profile` |
| `src/schemas/profile.schema.ts` | Zod schema for profile saves (date of birth rules, gender enum) |

### Helpers

| File | Lines | Purpose |
|---|---|---|
| `src/lib/errors.ts` | 49 | `ApiError` with typed codes and factory methods |
| `src/lib/jwt.ts` | 59 | Access-token signing/verification; opaque refresh-token generation and SHA-256 hashing |
| `src/lib/otp.ts` | 22 | `crypto.randomInt` code generation, bcrypt hash/compare |
| `src/lib/cursor.ts` | 32 | base64url encode/decode of `createdAt|id` keyset cursors |
| `src/lib/serializers.ts` | 89 | The **only** place where database rows become API JSON — keeps `email`, `codeHash`, `tokenHash` from ever leaking |
| `src/schemas/auth.schema.ts` | 37 | Zod request schemas for auth |
| `src/schemas/post.schema.ts` | ~110 | Zod request schemas: discriminated create body by `type` (default `POST`), feed filters/sort, option choice, comments |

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
| `scripts/chat-smoke-test.ts` | ~560 | 102 assertions: chat, requests, groups, realtime, API + raw-SQL security |
| `prisma/migrations/20260922000000_chat/migration.sql` | 252 | Chat tables, constraints, triggers, trigram index, RLS |
| `prisma/migrations/20260923000000_profile/migration.sql` | ~55 | Profile columns, `Gender` enum, faculty-role and field CHECKs |
| `scripts/profile-smoke-test.ts` | ~530 | 75 assertions: registration rules, role rules, privacy, photo pipeline against a Cloudinary stand-in |
| `prisma/migrations/20260924000000_post_types/migration.sql` | ~560 | Post types, reactions, polls/quizzes, notifications, branches, faculty fields, ranking function, 11 triggers, RLS, data remap |
| `scripts/feature-smoke-test.ts` | ~780 | 170 assertions: phase 10 features through the API and by raw SQL, on its own API instance (:4200) |
| `scripts/smoke-kit.ts` | ~100 | Shared fixtures: legacy unverified account (DB row + real access token), complete registration |
| `scripts/connections-smoke-test.ts` | ~560 | 153 assertions: connections, cooldown, mutuals, count cap, feed badge / filter / pin, likes, expiry sweeper incl. cancel-on-withdraw, DOB / bio, raw-SQL rules (:4400) |
| `prisma/migrations/20261006000000_connections_expiry/` | | Connections, notification subjects, post expiry columns + trigger, bio CHECK, graduationYear drop; `rollback.sql` |

**The UniLearn library (phases 28-30).** These were added after the inventory above was last
rewritten, so they are listed together rather than slotted in:

| File | Purpose |
|---|---|
| `src/db/mongo.ts` | The **only** module in the API that talks to either Mongo cluster: the read-only Exclutch archive and this project's uploads cluster, each connected lazily so neither can block start-up. Since phase 30 a cluster that refuses a connection is left alone for 30 s instead of being re-dialled on every request, and a client that failed to connect is closed rather than left monitoring a dead cluster |
| `src/services/library.service.ts` | The listing: reads both sources, derives semester and department from the archive's free text, merges, sorts (files that are gone sink), facet counts, paging. One source being down no longer empties the shelf - each is awaited separately and whatever answered is served |
| `src/services/library.types.ts` | The shapes both library services speak in, kept apart to break an import cycle |
| `src/services/libraryUpload.service.ts` | Members' own uploads: the Drive ticket, the row that describes the PDF, verification by other members, removal (which now also forgets the ratings) |
| `src/services/libraryRating.service.ts` | **Phase 30.** Star ratings, 1-5, one per member per document, in Postgres - see the model note below. Batched averages for a whole shelf, the viewer's own star, upsert-on-rate |
| `src/services/drive.service.ts` | Google Drive: resumable upload sessions, `describe`, link sharing, delete. The PDF bytes never pass through the API |
| `src/lib/academics.ts` | Reads the archive's free-text `branch` against the university's real departments and courses, cached ten minutes. Anything unreadable stays unlabelled rather than guessed |
| `src/routes/library.routes.ts` | `GET /library`, `GET /library/meta`, the upload endpoints, and (phase 30) `GET /library/documents/:source/:id` and `PUT /library/documents/:source/:id/rating` |
| `src/routes/share.routes.ts` | **Phase 30.** Public and unauthenticated, mounted **outside** the API prefix: `/l/:source/:id` (the link that gets pasted into chat apps, which hands off to the app's scheme), plus `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`. It never looks the document up, so nothing about the library is readable without signing in |
| `src/schemas/library.schema.ts` | Zod for the query, the uploads, the `(source, id)` pair a link carries, and the 1-5 rating |
| `prisma/migrations/20261019000000_library_ratings/` | `LibrarySource` enum + `library_ratings`, keyed `(source, documentId, userId)`, stars CHECKed 1-5, `ON DELETE CASCADE` to `users`; `rollback.sql` |
| `scripts/library-smoke-test.ts` | The library end to end. Needs **both** Mongo clusters |
| `scripts/library-rating-smoke-test.ts` | **Phase 30**, 14 assertions: ratings and the shared-link lookup. Needs only Exclutch and Postgres, so it still runs while the uploads cluster is unreachable |
| `scripts/drive-auth.mjs` | Mints the Drive refresh token; `--url` / `--code` for OAuth clients that cannot redirect to localhost |

> **Why ratings are in Postgres and not beside the documents.** Neither half of the library could
> hold them: the Exclutch archive is another project's database and read-only by instruction, and
> the uploads cluster is a separate Mongo that an outage can take away. One table keyed by
> `(source, documentId)` covers both halves, lets one query rate a whole shelf, and makes "one
> rating per member per document" a primary key rather than a convention.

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
| `hooks/useFeed.ts` | ~230 | `useFeed` (type/category/sort, de-duplicated), `patchPost`, `usePostReaction` (like/uprank, one request in flight per post), `useVotePoll`, `useAnswerQuiz`, create/delete |
| `hooks/useNotifications.ts` | ~55 | Activity list, unread count, mark read |
| `hooks/useComments.ts` | 63 | `usePost`, `useComments`, `useCreateComment`, `useDeleteComment` |
| `hooks/useMeta.ts` | ~50 | `useCategories`, `usePostTypes`, `useAuthConfig`, `useUniversities`, `useDepartments` (with branches) |
| `hooks/useReactQueryNative.ts` | 19 | Binds React Query's focus manager to `AppState` so polling pauses when backgrounded |
| `types/index.ts` | ~290 | Wire types mirroring API responses exactly (incl. chat, requests, realtime events) |
| `lib/realtime.ts` | ~180 | The single app-wide realtime socket (reconnect, token refresh, keepalive) |
| `lib/chatCache.ts` | ~100 | Message cache upsert + the outbox of unsent messages |
| `context/RealtimeContext.tsx` | ~100 | Socket lifecycle + folding events into the React Query cache |
| `hooks/useChat.ts` | ~260 | Conversations, messages, send/retry, read, groups, requests |
| `hooks/useUsers.ts` | ~60 | Debounced people search, user profile |
| `lib/profileValidation.ts` | ~100 | Student / Faculty registration rules (dependent branch, prefix, designation), shared with Edit Profile |
| `lib/photoUpload.ts` | ~170 | Pick, validate and upload a profile photo via a server-issued Cloudinary ticket |
| `lib/adminConfig.ts` | ~150 | **Phase 19.** The admin-controlled home-screen layout, the defaults compiled into the app, and `reconcileAppConfig` - the parsing that makes a server payload safe to render. No React Native imports, so it is testable on its own |
| `lib/adminContent.ts` | ~175 | **Phase 19.** Resolves the admin host (`EXPO_PUBLIC_ADMIN_URL`, else the Metro host on 4100 in dev); one fetch for the config and all four content types. Never rejects |
| `hooks/useAdminContent.ts` | ~55 | **Phase 19.** One React Query query for the lot, `staleTime` taken from the config itself; outside the feed's loading state |

### Screens

| File | Lines | Purpose |
|---|---|---|
| `app/_layout.tsx` | 90 | Providers (QueryClient → Auth → SafeArea) and the **auth routing guard** |
| `app/(auth)/welcome.tsx` | ~160 | First screen when signed out |
| `app/(auth)/sign-in.tsx` | ~290 | University email entry: format + domain check, accepted domains listed; shows the resolved API URL for debugging |
| `app/(auth)/verify.tsx` | 264 | OTP boxes, auto-submit on completion, resend cooldown, tap-to-fill dev-code banner |
| `app/(tabs)/index.tsx` | ~290 | Ranked feed, people search, Filter sheet (type + topic, server-side), infinite scroll, pull-to-refresh, verification banner |
| `app/(tabs)/notifications.tsx` | ~300 | Activity: announcement notifications (unread highlighted, tap opens the post) + replies on your posts |
| `app/(tabs)/profile.tsx` | 272 | Real profile fields, your posts, sign-out |
| `app/comments.tsx` | ~320 | Post detail (full PostCard) + flat comments (avatar/name open profiles) + composer |
| `app/create-post.tsx` | ~560 | Type (Post / Poll / MCQ Quiz / faculty Announcement + audience), options with correct-answer marker, category, title, body, tags |
| `app/(tabs)/chats.tsx` | ~470 | Inbox from the API: filters, local search, requests entry, empty/error states, `+` -> people search |
| `app/chat/[id].tsx` | ~420 | Direct or group conversation: inverted history, optimistic send + retry, day separators, sender names in groups |
| `app/user/[id].tsx` | ~560 | Another member's profile and posts + the Message action (all relationship states) |
| `app/search-users.tsx` | ~150 | Chat `+`: find someone -> open existing chat, or their profile with the request composer |
| `app/create-group.tsx` | ~260 | Name + multi-select members; also "add people" mode for owners |
| `app/group-info/[id].tsx` | ~240 | Members, owner badge, add people, leave |
| `app/message-requests.tsx` | ~280 | Received requests (Accept / Reject only - no Report) and sent requests |
| `app/profile-setup.tsx` | ~75 | Registration (Student or Faculty form, by email domain); the root layout routes incomplete accounts here |
| `app/edit-profile.tsx` | ~60 | Edit your own profile (same form, role read-only) |

### Components

`Avatar.tsx` (initials fallback — the API makes `avatarUrl` nullable), `AuthorHeader.tsx`,
`PostCard.tsx`, `InteractionButtons.tsx`, `StateViews.tsx` (Loading/Empty/Error, with a
dedicated offline message), `GoogleSignInButton.tsx` (split gate/button),
`BottomNavBar.tsx`, `FilterChip.tsx`, `SearchBar.tsx`, `TagPill.tsx`, `SideDrawer.tsx`,
`UserResultRow.tsx` and `UserSearchResults.tsx` (people search, shared by three screens),
`FacultyBadge.tsx` (blue badge, renders only for `role === 'FACULTY'`), `DateField.tsx`
(day/month/year picker), `ProfileForm.tsx` (Student / Faculty registration + edit). `Avatar.tsx`
draws the blue faculty ring from its `role` prop. Phase 10: `KeyboardAvoidingWrapper.tsx`
(measured keyboard overlap), `KeyboardAwareScrollView.tsx` (keeps the focused input visible),
`PostChoices.tsx` (poll + quiz blocks), `FeedFilterSheet.tsx`; `PostCard.tsx` exports
`useOpenProfile`. Phase 15: `AnimatedSplash.tsx` (launch screen over the app, replaces the spinner gate).
Phase 16: `ConnectionUI.tsx` (Connect button, connection note, count + mutuals, mutual sheet),
`DateTimeField.tsx` (wheel date-time picker in a `Sheet`); hooks `useConnections.ts`; lib
`pinnedPosts.ts` (pinned new posts per half), `confirm.ts` (Alert on native, `window.confirm` on web).

Phases 28-30, the UniLearn library: `components/LibraryShelfCards.tsx` (the two cards at the top
of UniLearn) and `components/AnimatedLibraryIcon.tsx`; `app/library/[kind].tsx` (one shelf, a
two-card grid with semester chips), `app/library/upload.tsx` (Share notes),
`components/LibraryFilterSheet.tsx` (department and course), `hooks/useLibrary.ts`,
`lib/libraryUpload.ts` (phone -> Drive, resumable). Phase 30 adds
**`components/LibraryDocumentSheet.tsx`** - the detail sheet a card now opens: subject, semester,
who shared it, 1-5 stars, Download and Share - and **`app/library/doc/[source]/[id].tsx`**, the
transparent route a shared link lands on, which shows that same sheet. There is **no `Linking`
listener anywhere**: expo-router maps the incoming URL onto that file from its path. What it does
not do is survive the auth gate, so `app/_layout.tsx` remembers where a signed-out visitor was
headed and resumes it after sign-in.

### Deleted (recoverable from mobile commit `2854177`)

`store/useAppStore.ts` (545 lines of mock data), `components/StoriesBar.tsx`,
`components/BannerCard.tsx`, `components/EditScreenInfo.tsx`, `app/modal.tsx`,
`app/edit-skills.tsx`, `app/symposium-registration.tsx`, `app/lab-opening/[id].tsx`,
`app/team-recruitment/[id].tsx`, `app/(tabs)/messages.tsx`. `app/(tabs)/explore.tsx` was removed
by the pre-phase-8 UI work (Explore tab dropped).

---

## 7. Live database state

Supabase, PostgreSQL 17.6, region `ap-southeast-1`.

As of 22 September 2026, after the chat work and test cleanup:

| Table | Rows | Notes |
|---|---|---|
| `universities` | 2 | SRMUH + the `UNAFFILIATED` placeholder |
| `departments` | 4 | Engineering, Science and Humanities, Law, Management (since 24 Sep; were CSE, ECE, IT, MECH) |
| `users` | 4 | Real accounts created from the app, all `VERIFIED_STUDENT`; none has completed profile setup yet (they will be asked on next launch) |
| `otp_codes` | 6 | |
| `refresh_tokens` | 30 | |
| `posts` | 5 | |
| `comments` | 6 | |
| `conversations` | 0 | Chat tables are empty: all test data was removed |
| `conversation_members` | 0 | |
| `messages` | 0 | |
| `message_requests` | 0 | |

As of 24 September 2026, after phase 10 and test cleanup: 6 users (5 students, 1 faculty; 5 have
finished setup, all on Engineering - 4 students with a branch; the faculty account will be asked
for prefix and designation), 6 posts (all `type = POST`, `rankedAt = createdAt`), 4 departments,
8 branches, and the new tables empty (0 likes, upranks, options, votes, attempts, notifications).

As of 19 October 2026 (phase 30): `library_ratings` created by migration
`20261019000000_library_ratings` and **empty** after `npm run db:clean-test` - the smoke suite's
ratings went with its throwaway accounts (`ON DELETE CASCADE` on `userId`). It is the only table
holding data *about* the library; the documents themselves are in Mongo, not Postgres.

Seeded verification rules:

| Email domain | Result |
|---|---|
| `stu.srmuniversity.ac.in` | `VERIFIED_STUDENT` at SRMUH |
| `srmuniversity.ac.in` | `VERIFIED_FACULTY` at SRMUH |
| anything else | **Rejected at sign-up since 24 Sep** (was `PENDING_MANUAL_VERIFICATION` at `UNAFFILIATED`; legacy accounts in that state stay read-only) |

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
- The API connects as `postgres`, which has **`BYPASSRLS`**. RLS policies can never protect data
  from the server; rules that must hold regardless of code path belong in constraints/triggers.
- Migrations with trigger functions (`$$` bodies) must be applied with `--whole`
  (`node scripts/apply-sql.cjs <file> --whole`; through `npm run db:apply` npm would swallow
  the flag). `--whole` also makes the file one implicit transaction.
- `pg_trgm` lives in the `extensions` schema (Supabase convention), which is on the
  `search_path`, so `gin_trgm_ops` resolves without qualification.
- Supabase has its own `realtime.messages` table. When inspecting `messages` through
  `information_schema`, filter by `table_schema = 'public'` or you will see its grants, not ours.
- `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` is the
  Prisma 7 spelling for "generate SQL against the live DB". No drift prints
  `-- This is an empty migration.`
- expo-router's typed-route generator, while a dev server is running, can add junk entries like
  `/../lib/realtime` to `.expo/types/router.d.ts` when non-route files change. Harmless; they
  disappear on the next clean start.
- **Profile saves use their own per-user limiter.** The shared `writeLimiter` is keyed per IP
  (20/min); many students behind one campus NAT would share it.
- Python/heredoc edits of `.ts` files: a `"\n"` inside a heredoc becomes a real newline and
  breaks the string - and `npm run dev` (tsx watch) reloads onto the broken file immediately.
- Cloudinary's docs show how to sign requests, but not how to verify an upload *response*;
  do not rely on the response signature - confirm assets through the Admin API.
- **Android keyboard + edge-to-edge:** `edgeToEdgeEnabled=true` means `adjustResize` does not shrink
  the window, so RN's `KeyboardAvoidingView` with no behaviour does nothing on Android. Use
  `KeyboardAvoidingWrapper` (measured overlap) - never add a bare `KeyboardAvoidingView`.
  Do not measure with RN's `Keyboard` events + `measureInWindow` either: the keyboard's `screenY`
  comes from `getWindowVisibleDisplayFrame()` and `measureInWindow` is root-view relative, and they
  disagree by a device-dependent amount (composer half-hidden on Motorola/OnePlus). The wrapper
  takes both numbers from `react-native-keyboard-controller` (native module - needs a rebuilt APK;
  `KeyboardProvider` in `app/_layout.tsx`).
- **UI kit:** buttons, cards, inputs, badges, switches etc. are React Native Reusables (shadcn for RN)
  in `components/ui/`, styled with NativeWind `className`. Their colour tokens live in `global.css` and
  mirror `constants/theme.ts` - change both together. Add more with
  `npx @react-native-reusables/cli@latest add <name>`. `Button` has app-specific `brand`, `unilife`,
  `unilearn`, `destructive-outline` variants and a `loading` prop. Loading states are skeletons
  (`components/PostSkeletons.tsx`, `components/ListSkeletons.tsx`), not spinners; spinners are only
  for an action in progress.
- **react-native-web** has no `TextInput.State` and no software keyboard; `Alert.alert` is a no-op
  there (so Sign out does nothing on web). Keyboard behaviour can only be verified on a device.
- **Registration and photo upload:** while Cloudinary is configured, registration needs a photo, so
  suites that register accounts (`smoke:chat`, `smoke:profile` Part A) need an API instance with
  photo upload off - `smoke:features` starts its own.
- **Sign-up only accepts university domains**, so tests cannot create an unverified account through
  the API any more; `scripts/smoke-kit.ts` inserts one and mints its token with the server's code.
- **Announcements notify real accounts.** Running `smoke:features` against the shared database
  briefly notifies the real users; `npm run db:clean-test` removes the posts and (by cascade) the
  notifications. Run it straight after.
- Triggers raise `check_violation`; the error handler does not map those, so a request that reaches
  one gets a 500. Services pre-check every rule, so the triggers are a backstop - keep it that way.
- Realtime delivery is **in-process** (`src/realtime/hub.ts`). Running more than one API instance
  would require a shared bus (Postgres `LISTEN/NOTIFY` or Redis) - clients connected to instance A
  would not hear writes handled by instance B.

---

## 9. Environment variables

Names only — never commit real values. `Backend/.env.example` and
`SRM_SocialNetwork/.env.example` are the templates.

**Backend/.env** — `NODE_ENV`, `PORT`, `API_PREFIX`, `TRUST_PROXY`, `CORS_ORIGINS`,
`DATABASE_URL`, `DIRECT_URL`, `DB_POOL_MAX`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
`JWT_ISSUER`, `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS`, `OTP_LENGTH`,
`OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`,
`OTP_EXPOSE_IN_RESPONSE`, `EMAIL_PROVIDER` (`console` | `resend` | `brevo` | `gmail`), `EMAIL_FROM`,
`RESEND_API_KEY`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `GMAIL_CLIENT_ID`,
`GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER`, `GMAIL_FROM_NAME`,
`GOOGLE_AUTH_ENABLED`, `GOOGLE_CLIENT_IDS`, `SEED_UNIVERSITY_NAME`,
`SEED_UNIVERSITY_SHORTNAME`, `SEED_STUDENT_DOMAINS`, `SEED_FACULTY_DOMAINS`,
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (all three or none),
`CLOUDINARY_AVATAR_FOLDER`, `PROFILE_PHOTO_MAX_BYTES`. (`CLOUDINARY_API_BASE_URL` exists only so
the test suite can point a second instance at a local stand-in; leave it unset.)
Phase 18d: `TRUST_PROXY` unset = on when Railway's `RAILWAY_ENVIRONMENT` is present, off elsewhere.
Phase 17: `PUSH_NOTIFICATIONS_ENABLED` (default `true`), `EXPO_ACCESS_TOKEN` (secret; only when Expo
push "enhanced security" is on), `EXPO_PUSH_API_URL` (tests only - leave unset).
Phases 28-29 (the library): `EXCLUTCH_MONGODB_URI`, `EXCLUTCH_MONGODB_DB`, `EXCLUTCH_NOTES_COLLECTION`
(the read-only archive - empty URI switches the shelves off rather than failing);
`LIBRARY_MONGODB_URI`, `LIBRARY_MONGODB_DB`, `LIBRARY_UPLOADS_COLLECTION`, `LIBRARY_UPLOAD_MAX_BYTES`
(members' own uploads); `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`,
`GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID` (all four or uploading is off).
Phase 30 (shared links): `PUBLIC_BASE_URL` - this API's public origin, which is what a shared document
link points at (`<origin>/l/<source>/<id>`). **Unset, Share still works** but emits a `uniconnect://`
link, which chat apps do not make tappable. `APP_SCHEME` (default `uniconnect`), `ANDROID_PACKAGE` and
`IOS_BUNDLE_ID` default to the real ones. Set `ANDROID_CERT_FINGERPRINTS` (SHA-256 of the app signing
cert, from `eas credentials -p android`; comma-separate several) and `IOS_APP_ID`
(`<APPLE_TEAM_ID>.<BUNDLE_ID>`) and the server serves `/.well-known/assetlinks.json` and
`/.well-known/apple-app-site-association`, which make a shared link open the app with no browser in
between. Left empty those two files are a deliberate 404 - a site claiming a link it cannot prove is
worse than one claiming nothing.

**SRM_SocialNetwork/.env** — all optional: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_PREFIX`,
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`,
`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. The API URL is auto-detected in local development.
The app needs **no** Cloudinary configuration - everything arrives in server-issued tickets.
Phase 19: `EXPO_PUBLIC_ADMIN_URL` - the admin dashboard's origin, for banners, promotions, admin
announcements and clubs. Leave it blank in development (the host is inferred from Metro on port 4100).
**A release build needs it set**, or the feature is simply off - which is a supported state, not an
error: the app falls back to the defaults compiled into `lib/adminConfig.ts` and the home screen
looks exactly as it did in phase 18f.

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

Verification commands: `npm run smoke`, `npm run smoke:chat`, `npm run smoke:profile`, `npm run smoke:privacy` (phase 17, own instance),
`npm run smoke:features` and `npm run smoke:sections` (the last two start their own instance;
add `DB_POOL_MAX=2` when the Supabase pooler is busy)
(backend, server must be running; `smoke:profile` also starts its own second instance on port
4100; follow with `npm run db:clean-test`), `npx tsc --noEmit` (both), `npm run db:doctor`
(backend).

The realtime socket needs no extra setup: it is served on the same port as the API
(`ws://<host>:4000/api/v1/realtime`), so the same Windows Firewall rule covers it.

Phase 19 - the admin dashboard is optional and runs separately:

```bash
# terminal 3 - admin dashboard (only for banners / promotions / announcements / clubs)
# Its own repository since 20 Oct 2026 - clone it if that folder is not there:
#   git clone https://github.com/sanskar-srm/UniConnect_Admin.git
cd C:\Projects\AppDev\UniConnect_Admin
npm install                  # .env is gitignored - copy it over, or fill in from .env.example
npm run dev                  # API on :4100
npm run dev:client           # dashboard on :5174
```

Without it the app shows no admin content and nothing else changes. **Beware port 4100:**
`Backend/scripts/profile-smoke-test.ts` starts its photo stand-in on the same port, so
`npm run smoke:profile` fails with `EADDRINUSE` while the admin server is up. Stop one, or set a
different `PORT` in `UniConnect_Admin/.env`.

---

## 11. Explicitly NOT built

Do not assume these exist; do not fake them in the UI.

**Since phase 11 these DO exist:** photo posts (UniLife only, 1:1 / 4:5), meetups, anonymous
confessions, teammate and hackathon join requests, the UniLearn department filter.

**No endpoint, and intentionally absent from the UI:** saves/bookmarks (push notifications exist
since phase 17), mentions, notifications for comments (likes notify since phase 16), changing a poll vote or
retaking a quiz, editing posts, full-text search of posts, follows (connections exist since phase 16; there is
deliberately no way to list anyone's connections),
blocking users, reporting (deliberately excluded from message requests by the user),
editing/deleting individual messages (whole chats can be deleted since phase 13), typing indicators, online presence, per-message read receipts,
renaming groups, removing other members from a group, and cancelling a sent request.

**No longer required** (not the same as absent): a **profile photo at registration** - since
phase 25 a member may upload one, pick one of two built-in avatars, or keep their initials. Do
not reinstate the requirement; `isProfileComplete` and `validateProfile` both say so in comments.

**Out of scope per the original brief** (phase 11 added hackathon teams, teammate calls and
UniLife photo posts; the rest still stands): clubs/events, mentorship,
resource vault, opportunity board, AI features, a moderation/admin panel (phase 13 added only the hardcoded admin's post removal),
**file/video upload, and image upload other than profile photos** (so no chat attachments
and no group avatars), nested comment replies, and password
login (this app is OTP + Google only — there is no password field anywhere, by design).

---

## 12. Next steps, in priority order

000000000000000. **Phase 33 follow-up: Web PWA deployment & CORS allowlisting.** The web PWA is built
   and verified locally (`npx expo export --platform web`). Before publishing the PWA: (a) When hosting
   on Vercel or a custom domain, add the deployed web origin to Railway's `CORS_ORIGIN` (or Express CORS
   allowlist) so browser fetch requests with credentials succeed. (b) Verify `EXPO_PUBLIC_API_URL`
   points to the production Railway backend. (c) Test standalone PWA installation and offline fallback on
   desktop Chrome and mobile Android/iOS browsers. See phase 33.

00000000000000. **Phase 29: finish the Google Drive setup, then upload something.** Uploading is
   built but **off**: `GET /library/meta` reports `uploadsEnabled: false` and the app hides the button
   until the server has Drive credentials. In the Google Cloud project that owns the uploads folder:
   enable the **Google Drive API**, add yourself as a **Test user** on the OAuth consent screen, create
   an OAuth client of type **Desktop app**, put its id and secret in `Backend/.env`, then
   `cd Backend && npm run drive:auth` - **all of this is done** (19 Oct 2026) and an upload has been
   walked end to end on the emulator. What is left: (a) **publish the OAuth consent screen** (Testing ->
   Production) or the refresh token dies after seven days and uploading stops; `drive.file` is not a
   sensitive scope, so no Google verification is needed. (b) Have a **second** account verify someone
   else's upload on a device. (c) Set `LIBRARY_MONGODB_URI`, the four `GOOGLE_DRIVE_*` values and
   `EXCLUTCH_MONGODB_URI` on Railway before an app build with phase 29 ships. (d) The Mongo password and
   the OAuth client secret were pasted in chat - rotate both before this is public.

0000000000000. **Phase 28: the library on a phone, and the API deployed.** (a) Set
   `EXCLUTCH_MONGODB_URI` on Railway (and `EXCLUTCH_MONGODB_DB` / `EXCLUTCH_NOTES_COLLECTION` if they ever
   differ) and deploy **before** an app build with phase 28 ships - without it the two screens show
   "not configured". (b) Open both screens on a device: the cards' animation (and with reduce motion on),
   a semester chip, a search, and a tap that opens a Drive document and a Supabase-hosted one. (c) Decide
   whether the derived semester is good enough: 52 of 62 notes name none, so "Not labelled" is the biggest
   shelf. (e) **Decide what happens to the 23 documents whose files are gone** (phase 28a): the Supabase
   project behind them no longer exists, so the only real fixes are upstream - re-upload the files and
   update those documents' `url`, or accept that the titles stay listed as "File unavailable". The honest fixes are upstream (a semester field on the collection) or a mapping the dashboard
   owns - not more guessing in `readSemesters()`. (d) Decide whether the library deserves a search over
   both shelves at once, and whether it should also be reachable from the drawer.

000000000000. **Phase 26: restart the admin server, then look at a society.** The new
   `admin_club_events` table and the three new `admin_clubs` columns are created at startup
   (`createAdminSchema()`, idempotent), so until the restart every club route 500s on the missing
   columns. Then `cd UniConnect_Admin && npm run smoke` (24 new checks, never run), add an event
   to a society in the dashboard, and open that society in the app: What's on, When and where,
   Links, Get in touch. See phase 26.

00000000000. **Phase 25: apply the migration.** `20261018000000_avatar_preset` is written but
   **not applied**, and the API now reads `users.avatarPreset` - so every user read fails against
   the database until it is. Per `Backend/DATABASE.md`:
   `npm run db:apply prisma/migrations/20261018000000_avatar_preset/migration.sql`,
   `npm run db:record`, `npm run prisma:generate`. Then `npm run smoke:profile` (it asserts the
   new rules), then walk registration on a device: no picture at all, each avatar, then a photo
   replacing an avatar. Deploy the API **before** an app build ships. See phase 25.

0000000000. **Phase 24 follow-up.** Search a club on Home, tap it, and check the page - cover, logo,
   description and each link. Open the same club from the drawer directory and confirm it lands on the
   same page, and that a link chip there still opens the link rather than the page. (The "members,
   events or a follow" question this item used to end on was **answered in phase 26**: events, plus
   meet and contact details. A follow and a members list were both turned down - see phase 26.)

000000000. **Phase 23 follow-up.** Type a club name into the Home search bar and check the card appears
   above a "People" heading, and that the chat "+" still searches people only. Then decide whether clubs
   should be findable anywhere else - the matcher is shared, so each extra surface is about one line.

00000000. **Phase 22 follow-ups.** (a) **Restart the admin server on 4100** - it is still running the
   pre-phase-4 code, so it has neither the new tables nor `/api/notices`; a restart creates both.
   (b) Open the dashboard and actually click through **Content -> Notices -> New notice** and the
   **When** field on Notifications; neither page has been seen rendered. (c) Schedule a push a few
   minutes out and confirm it fires - no scheduled push has been delivered yet. (d) Decide whether 3
   notices at once is the right cap (`App screens -> Notices -> How many`).

0000000. **Phase 21 follow-up.** Sign in as a student and actually look at UniLife: a banner pinned above
   the first post, its "x" closing it and it staying closed across a reload, and a promotion sitting
   between posts. This is the last unverified piece of phases 19 and 21 and needs nothing but an account.
   Then decide whether banners and promotions should also appear in UniLearn (**Show in**, per surface in
   the dashboard) and whether 5 posts between promotions is the right spacing
   (`POSTS_BETWEEN_PROMOTIONS` in `lib/feedRows.ts` - a release to change, unlike the dashboard settings).

000000. **Phase 20 follow-ups (iOS push).** Nothing iOS has ever been built or run, so this is all
   unverified. (a) Apple Developer Program membership. (b) APNs key into EAS - easiest is to let EAS
   create it: `npx eas credentials -p ios` -> Push Notifications -> Set up a new key. (c) Confirm the App
   ID `com.sanskar0810.uniconnect` has the Push Notifications capability. (d) `npx eas build -p ios
   --profile preview` (no Mac needed) and work through phase 20's seven-step test plan on a physical
   iPhone - the simulator never delivers push. (e) Decide on Time Sensitive notifications for messages
   (needs an Apple-approved entitlement) and whether the badge should be exact on background pushes.
   (f) **Do not** register an iOS app in Firebase or add `GoogleService-Info.plist` - see phase 20's
   decision table before reopening that question.

00000. **Phase 17 follow-ups (legal, deletion, push).** In order:
   (a) Deploy: Railway runs `npx prisma migrate deploy` for `20261013000000_legal_privacy_push` and
   `20261013120000_notify_everything` (phase 18); deploy the
   API **before** the new app build (the new app needs the consent / deletion / push endpoints; old builds keep
   working, and their users meet the consent screen after updating).
   (b) Fill the placeholders in `SRM_SocialNetwork/content/legal/entity.ts` and get the texts reviewed by a
   lawyer (`LEGAL_AUDIT.md` sections 7 and 8).
   (c) Host the Privacy Policy, Terms and an account-deletion page on a public website (Play requires the
   deletion URL; both stores need the policy URL).
   (d) Push setup: `google-services.json` + `app.json` + `.gitignore` (FCM key protection) done and prebuild verified.
   Next: upload `FCM V1 key.json` to EAS (`npx eas credentials` -> Android -> Google Service Account -> FCM V1),
   rebuild (`npx expo prebuild -p android` + `run:android` or EAS preview build), and test on a real Android 13+ phone:
   permission dialog on open -> sign in -> welcome notification -> `push_tokens` row; a message / like /
   connection request from a second account while the app is foregrounded, backgrounded and killed; each tap
   opens the right screen; the open chat shows no banner for itself; badge = unread Activity; sign-out
   removes the token. Also the legal screens (condensed in phase 18f).
   (e) Write the erasure runbook / script and process deletion requests within 30 days (`LEGAL_AUDIT.md` R3);
   build the admin dashboard on `/admin/deletion-requests`.
   (f) Decide: 18+ (R4), report / block (R5), gender optional (M1), replace `SRM_SocialNetwork/LICENSE` (R6).
   (g) Commit (see phase 17, "Commit").
   (h) Project log book (`Project Log Book Record (1).docx`, repo root, **tracked**) is current to
   **20 October 2026 with 31 entries** (rows 19-31 added for phases 18d-32, the load test and the
   admin-repo split). Keep adding a row per working day; the Student and Supervisor signature
   columns are deliberately left blank for signing on paper.

0000. **Phase 16 follow-ups.** (a) Deploy: make sure Railway's pre-deploy runs `npx prisma migrate deploy`,
   then push - the API must be live before an app build with phase 16 ships (older builds keep working).
   (b) Confirm the starred assumptions in phase 16's table (Host Hackathon = the existing hackathon-team type,
   1-hour poll grace, the rejecter may ask any time, pins realtime-only, graduation year dropped). (c) On a
   device: Connect states, the wheel picker's scrolling and snapping, Activity Accept / Reject, a meetup
   passing its start time, a team filling and a member leaving. (d) Commit (see phase 16, "Commit").

000. **Phase 15 on a device** (needs a native rebuild for the splash). Scroll both Home sections fast and
   slow and check the controls collapse without the content jumping. Pull to refresh on iOS: the spinner
   may be hidden under the floating controls, because `progressViewOffset` is Android-only. Check the
   filter sheet's open, close and drag, the bento tiles in both sections and in dark mode, and the
   native → animated splash hand-over in light and dark. If the app's theme differs from the system's,
   the background colour changes during the hand-over. If Chats, Activity or Profile jitter, move them
   to FlatList as well.

00. **Phase 14 follow-ups.** (a) Install a `preview` APK and check on a phone: the Home filter sheet (open, swipe down,
   Back), Settings → Appearance and its fade,
   long-press delete in a direct chat and a group (as owner and as member), and that background refreshes
   no longer flash the spinner. (b) Get a domain, verify it in Brevo and send from it; the current
   `@gmail.com` sender may be junked by strict university inboxes. (c) Confirm Railway's pre-deploy runs
   `npx prisma migrate deploy`. (d) Rotate the Cloudinary key and the Google OAuth client secret, which
   were pasted in chat. (e) Commit the pending mobile work: `app.json` projectId, `eas.json`, and the
   uncommitted keyboard and layout edits from before this session.

0. **Phase 13 check by the owner.** Sign in once as `sanskarbhadani.tuff17@gmail.com` (dev OTP banner),
   complete registration, confirm the golden badge / profile / post look, remove a test post and see
   "Deleted by Admin" from a second account; delete a chat from both the inbox and the chat screen.

0a. **Phase 12 (UI redesign) on a device.** Rebuild (`expo prebuild -p android` + `run:android` from
   the `subst` drive), then walk the main flows in light and dark: feed scroll and recycling (quiz /
   poll / meetup state must not jump between posts), likes and double tap, filter sheet, chat send,
   comments, registration, profile. Then decide on the phase-12 "Needs a decision" list and merge
   `ui-redesign` into `feature/unilife-unilearn`.

0b. **Phase 11 follow-up.** (a) Resolve the Supabase session-pooler saturation and
   re-run `npm run smoke` against baseline `3f92875` and the branch alternately to rule a comment-path
   regression in or out (phase 11, "Blocked / open issue"). (b) Manual pass of the new Home on the
   web build at 360 px and on an Android phone, incl. one real photo post to Cloudinary (check the
   asset lands in `unilife/posts/<userId>/` at 1080 px and is deleted with the post). (c) Then open a
   PR from `feature/unilife-unilearn`; follow-ups are listed under phase 11 "Remaining issues".

1. **Write `IMPLEMENTATION_REPORT.md`** at `Backend/`. This is an outstanding required
   deliverable from the original brief. It needs: overview, architecture decisions, a
   chronological implementation log, errors and difficulties encountered with how each was
   resolved, a Mermaid data-flow diagram, control flow, dependency list with justification,
   how to run, and known limitations. Section 4 and section 8 of this file contain the
   substance; `Working.pdf` contains the diagrams.

2. **Cloudinary: real upload test.** As of 24 September the three `CLOUDINARY_*` values are set
   in `Backend/.env` and the API reports photo upload ON (the 5 registered accounts already have
   photos). Still untested end to end on a phone: pick -> crop -> upload -> profile shows the
   photo -> replace it -> confirm the old asset is gone in the Cloudinary console.

3. **Keyboard pass on real devices (phase 10).** The wrapper was rewritten for edge-to-edge
   Android but could only be type-checked and bundled here. Try an Android 15+ phone, an older
   Android phone and an iPhone: sign-in, verify, both registration forms, the composer (poll/quiz
   options near the bottom), comments, chat, and the message-request composer on a profile.

4. ~~Decide on the registration photo~~ - decided in **phase 25** (18 Oct 2026) after member
   feedback: the requirement is gone from `isProfileComplete` and `saveProfile`, and two built-in
   avatars sit beside the upload button with the initials behind both.

5. ~~Push notifications~~ - built in phase 17 (Android device test pending, see 00000 (d); iOS
   config done in phase 20, never built or run, see 000000).

6. **Faculty email domain** (`SEED_FACULTY_DOMAINS` = `srmuniversity.ac.in`) decides who can post
   announcements now, as well as the Faculty badge. It is confirmed by the phase-10 brief.

7. **Google OAuth**: create the Google Cloud OAuth client, set `GOOGLE_CLIENT_IDS` and
   `GOOGLE_AUTH_ENABLED=true` on the server plus `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` in
   the app. The code is finished on both sides; only credentials are missing. Register the
   redirect URI against the `uniconnect` scheme (was `srmsocialnetwork` until 13 Oct 2026).

8. **Real OTP email**: set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`. The provider is
   already written. Then set `OTP_EXPOSE_IN_RESPONSE=false`.

9. **Automated tests.** There are smoke suites but no unit tests. The highest-value targets
   are `verification.service.ts` (the domain policy) and `session.service.ts` (rotation and
   reuse detection).

10. **Chat follow-ups**, roughly by value:
   - Test the chat on a physical device (backgrounding, network switches, token expiry after
     15 minutes on an open socket). Only the web build was exercised in this session.
   - Push notifications for new messages/requests (Expo push tokens + a send on `publish`).
   - Idempotent sends: a retry after a lost HTTP response can create a duplicate message.
     Fix by storing `clientId` with a unique `(senderId, clientId)` index.
   - Blocking, and a way to cancel a sent request.
   - If the API is ever scaled beyond one instance, move `publish()` onto Postgres
     `LISTEN/NOTIFY` or Redis pub/sub.

11. Then, and only then, new features — for example nested comment replies (`parent_comment_id` was deliberately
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
- **Chat access = membership.** Every conversation query goes through `requireMembership()`;
  answer 404 (not 403) to non-members. Never accept a sender id from the client.
- **Publish realtime events only after the write has committed**, and keep events small -
  clients refetch through REST, which stays the source of truth.
- **Faculty identity comes from `role` only.** Pass `role` to `<Avatar>` and render
  `<FacultyBadge role=...>` next to names; never add a stored or computed "show badge" flag.
- **A profile write is always `/users/me`.** Never add a route or field that names the user
  being edited, and never let the client set `role`.
- **Mobile: never open a socket in a screen.** Subscribe to `realtime` via the provider; one
  connection per app.
- **Post visibility is `visibleTo()` in `post.service.ts`.** Every post read or write goes through
  it (department announcements are 404 outside their department).
- **Role-restricted or one-per-user rules live in the database too** (CHECK, unique key or trigger),
  with the service checking first so users get a clear 4xx.
- **Never serialize a quiz answer except through `serializePost`'s viewer state**, and load
  `quiz_keys` only for quizzes the viewer wrote or answered.
- **Mobile: keyboard handling is `KeyboardAvoidingWrapper` + `KeyboardAwareScrollView`.** No bare
  `KeyboardAvoidingView`; no text inputs inside `Modal`s.
- **Mobile: change a post in the cache with `patchPost`**, so every feed variant and the detail agree.
- Match existing style: backend uses double quotes, the mobile app uses single quotes. Both
  are strict TypeScript with no `any` escapes in new code.
- Commit messages: imperative subject, blank line, body explaining *why*.
- Prefer verifying against the running system over assuming.
- **Mobile: colours come from `theme/tokens.ts` only** - Tailwind token classes or `useTheme().colors`.
  No hex codes in components, no new `COLORS.*` uses. Ink on a primary fill is `primaryForeground`,
  on an accent fill `onAccent`.
- **Mobile: never add or remove `active:` / `hover:` / `shadow-*` / `transition-*` classes based on
  state** - keep them in the base classes and toggle plain colours (or use an inline style).
- **Mobile: Reanimated's `Animated.View` does not take `className`** - put layout classes on an
  inner `View`.
- **Mobile: nothing above a scrolling list may change height while it scrolls.** Float collapsing
  controls over the list and pad the list instead (see Home, phase 15).
- **Mobile: `Sheet` callers act after the close.** Use `onClosed` for work that re-renders a lot (such as
  applying a filter); doing it with `onClose` stutters the animation.
- **Mobile: in FlashList cells, key per-post stateful children by post id** (recycling reuses
  components across items).
- **Never reveal a confession's author through a side channel**: no connection badge, no
  `from=connections` match, no `post.created` fan-out for anonymous posts.
- **Never return anyone's connection list.** Counts (capped at 100 server-side) and mutuals (an
  intersection with the caller's own) are the only things exposed.
- **Anything that expires keeps its schedule on the row** (`autoDeleteAt` / `autoDeleteWarnAt`)
  and is acted on by `expiry.service.ts`; never by the client or an in-memory timer.
- **New notification kinds must stay invisible to old clients** unless they can render them: since phase 18 a
  new kind goes into `scope=everything` only (`notification.service.ts`); `all` and `legacy` are frozen lists.
  Give it wording in the app (`describe()` in `app/(tabs)/notifications.tsx`) and in `push.service.ts`, map it to a
  push category, and never store an actor on a confession row.
- **Legal text lives in `SRM_SocialNetwork/content/legal/`, never in screens.** Placeholders are defined once
  in `entity.ts`. Any new kind of personal data, SDK, permission or third party goes into
  `dataInventory.ts` (which feeds the Data screen and the Privacy Policy) and `LEGAL_AUDIT.md`.
- **Changing the Terms or Privacy Policy materially = bump the version in BOTH** `content/legal/entity.ts`
  and `Backend/src/config/legal.ts`. Every account is then re-prompted; the server refuses other versions.
- **Pushes are derived from realtime events** (`push.service.ts` subscribes via `onPublish` in
  `realtime/hub.ts`). To push something new, publish an event after the commit and map it there - never
  call the push API from a route. Push text never contains message content, emails or a confession's author.
- **Notification permission is asked once, when the app opens** (`PushContext`, phase 18e - the owner's
  decision, replacing the earlier "never on launch" rule). Elsewhere use `usePush().enable()` from an explainer;
  never re-prompt after a refusal.
- **Only `lib/push.ts` touches `expo-notifications`, and only through its lazy `require`.** A static import of
  a native-module package from anything the root layout loads crashes every build that lacks the module.
- **Deletion requests are never hard-deleted**, and nothing in the deletion flow erases user data
  automatically - erasure is an explicit operator step.
- **Minimum age is `MINIMUM_AGE_YEARS`** (`Backend/src/config/legal.ts`, `content/legal/entity.ts`); never a
  literal.
- **Regenerate open-source attributions** after any dependency change: `node scripts/generate-licenses.js`
  in `SRM_SocialNetwork/`.
