# UniConnect mobile — backend integration

The Expo app now talks only to the UniConnect API (`../Backend`). There is no mock data
anywhere in `app/`, `components/` or `hooks/`: every value on screen came from an HTTP
response, or the screen says plainly that the feature has no endpoint yet.

## Running both halves

```bash
# terminal 1 - API
cd ../Backend
npm run dev            # http://localhost:4000, API at /api/v1

# terminal 2 - app
npm start
```

**You do not normally need to set `EXPO_PUBLIC_API_URL`.** The app reads the host Expo is
already serving Metro from and points the API at port 4000 on that same machine, which is
what makes Expo Go on a physical phone work. Android emulators fall back to `10.0.2.2`,
iOS simulators to `localhost`. Override it in `.env` only when pointing at a deployed API.

The sign-in screen prints the resolved API URL at the bottom — check there first if
requests fail.

## Architecture

| Layer | File | Responsibility |
|---|---|---|
| Config | `lib/config.ts` | Resolves the API host per platform; polling interval |
| Token store | `lib/storage.ts` | expo-secure-store on native, localStorage on web |
| HTTP | `lib/api.ts` | Typed endpoint methods, `ApiError`, single-flight 401 refresh |
| Cache | `lib/queryClient.ts` | React Query client + the key factory |
| Session | `context/AuthContext.tsx` | Bootstrap, OTP/Google sign-in, sign-out, expiry |
| Data | `hooks/useFeed.ts`, `hooks/useComments.ts`, `hooks/useMeta.ts` | Queries, mutations, invalidation |
| Wire types | `types/index.ts` | Mirrors the API response shapes exactly |

### Token refresh

`lib/api.ts` retries a 401 exactly once after refreshing. The refresh is **single-flight**:
three screens querying in parallel on an expired access token produce one refresh call, not
three. That matters because the server rotates refresh tokens and treats a replayed token as
a leak — parallel refreshes would revoke the whole session.

If the refresh itself fails, the API client calls back into `AuthContext`, which clears the
session and routes to sign-in with an "expired" notice.

### Live data

There are no websockets. Instead:

- Feed polls every 30s (`LIVE_REFRESH_INTERVAL_MS`), comments every 12s.
- `hooks/useReactQueryNative.ts` wires React Query's focus manager to `AppState`, so polling
  pauses while backgrounded and refetches the moment the app returns.
- Pull-to-refresh on the feed, explore and profile.
- Mutations invalidate the affected keys (`createComment` invalidates the comment list, the
  post, and every feed page, because `commentCount` is shown on the card).

Swapping to websockets later means replacing the `refetchInterval` values with cache writes;
no screen changes.

## What each screen reads

| Screen | Endpoint |
|---|---|
| `(auth)/sign-in` | `GET /auth/config`, `GET /universities`, `POST /auth/otp/request` |
| `(auth)/verify` | `POST /auth/otp/verify`, `POST /auth/otp/request` (resend) |
| `(tabs)/index` | `GET /meta/categories`, `GET /posts` (cursor paginated, category filter) |
| `(tabs)/explore` | Same feed, client-side text filter over loaded pages |
| `(tabs)/notifications` | `GET /posts?authorId=me` — real replies on your own posts |
| `(tabs)/profile` | `GET /auth/me`, `GET /posts?authorId=me`, `POST /auth/logout` |
| `comments` | `GET /posts/:id`, `GET/POST /posts/:id/comments`, `DELETE /comments/:id` |
| `create-post` | `GET /meta/categories`, `POST /posts` |

## Deliberate omissions

These were removed rather than faked, because the API has no endpoint for them:

- **Likes and saves** — `likeCount` exists in the schema but nothing can write it, so the
  heart and bookmark buttons are gone. Comment, share and delete all hit real endpoints.
- **Direct messages** — the Messages tab was deleted; Explore took its slot in the nav bar.
- **Notifications** — the Activity tab shows real comment activity on your own posts and
  states outright that push/mentions/DMs are not built.
- **Symposium, lab openings, team recruitment, skills editing** — these screens rendered
  sub-objects (`eventInfo`, `labInfo`, `teamInfo`, `skills`) that only ever existed in the
  mock store. Deleted; recoverable from the `Checkpoint: mock-data prototype` commit.
- **Stories bar, banner card** — hardcoded content with no source of truth.
- **Full-text search** — Explore filters the pages it has already loaded and labels itself
  as doing exactly that.

## Verification states

The UI never hides why an action is unavailable:

- `VERIFIED_STUDENT` / `VERIFIED_FACULTY` — can post and comment.
- `PENDING_MANUAL_VERIFICATION` (e.g. a gmail.com signup) — a banner on the feed explains
  the limit, the compose button is hidden, and the comment composer is replaced with a note.
- Session expiry — routed to sign-in with an explicit message.

## Admin-managed content (the second backend)

Banners, promotions, admin announcements and the clubs directory do **not** come from
`../Backend`. They come from the admin dashboard in `../UniConnect_Admin`, which is a separate
service with its own database tables and its own public, unauthenticated read API.

The point of that split is that an admin can change what the home screen shows — the images,
the words, the links, the schedule, and whether a surface appears at all — **without a rebuild
and without a Play Store release**.

| Layer | File | Responsibility |
|---|---|---|
| Rules | `lib/adminConfig.ts` | The home-screen layout, the compiled-in defaults, and the parsing that makes a server payload safe to render. No React Native imports. |
| Fetch | `lib/adminContent.ts` | Resolves the admin host; one request for the config and all four content types. Never throws. |
| Cache | `hooks/useAdminContent.ts` | One React Query query, with its `staleTime` taken from the config itself. |
| Blocks | `components/admin/AdminBlocks.tsx` | The banner carousel, promotion card and announcement card. |
| Layout | `components/admin/AdminFeedHeader.tsx` | Draws the enabled blocks, in the dashboard's order, for one half of the home page. |
| Screen | `app/clubs.tsx` | The clubs directory, opened from the side drawer. |

### Configuration

```bash
# .env - leave blank in development
EXPO_PUBLIC_ADMIN_URL=https://admin.example.com
```

Blank in development: the host is inferred from Metro on port 4100, the same trick
`lib/config.ts` uses for the main API. A **built** app has no Metro host to infer from, so a
release build needs this set — and that is the only release this feature ever needs.

### What it does when things go wrong

Nothing. That is the design, and it is worth being explicit about:

- **No `EXPO_PUBLIC_ADMIN_URL` in a release build** → no requests, no blocks, home screen
  exactly as it was before this existed.
- **Admin host down, slow or offline** → 8-second timeout, then the same.
- **A response this build cannot read** → `reconcileAppConfig` discards it and uses the
  defaults compiled into `lib/adminConfig.ts`.
- **A single bad field** → that field falls back; the rest is used.

A failure and the feature being switched off are deliberately indistinguishable, and neither
is an error state. The feed below the blocks is the app; this is decoration above it, and it
never gates rendering or throws into the feed's loading state.

### What the dashboard controls, and what it does not

**Without a release:** whether announcements, banners and promotions are drawn at all; which
half of the home page each appears in; their order; how many of each; the banner carousel's
speed; whether the Clubs entry appears in the drawer and what it is called; how often the app
re-checks; and of course all of the content itself.

**With a release:** a surface this build has no code for. The config names surfaces and the
app draws the ones it knows — an unknown name is ignored rather than guessed at.

### Tests

```bash
npm test     # node --experimental-strip-types --test lib/__tests__/*.test.ts
```

Ten tests over `reconcileAppConfig` and `showsIn`: the code that decides what a student sees,
parsing a payload from a service this app does not control. They use Node's own TypeScript
support, so no test framework was added. Expo's base tsconfig sets
`customConditions: ["react-native"]`, which is right for app code and stops `node:test`
resolving — so the tests have their own `lib/__tests__/tsconfig.json` and are excluded from
the app's.
