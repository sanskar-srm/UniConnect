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
