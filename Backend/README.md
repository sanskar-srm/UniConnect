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

Verify it end to end (server must already be running in another terminal):

```bash
npm run smoke
```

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

The server refuses to boot on invalid config: `src/config/env.ts` validates everything with
zod and prints the offending keys.

## API

All responses are `{ "data": ... }` on success and
`{ "error": { code, message, details?, requestId } }` on failure.

### Auth — `/api/v1/auth`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/config` | — | Feature flags for the client (is Google enabled, OTP policy) |
| `POST` | `/otp/request` | — | Signup **and** login. Unknown email + `fullName` creates a `PENDING_OTP` account |
| `POST` | `/otp/verify` | — | Redeems the code, settles verification status, returns user + tokens |
| `POST` | `/google` | — | Verifies a Google ID token server-side. Login method only — never auto-verifies |
| `POST` | `/refresh` | — | Rotates the refresh token; old token is revoked |
| `POST` | `/logout` | — | Revokes the token's whole rotation family server-side |
| `POST` | `/logout-all` | Bearer | Revokes every session for the user |
| `GET` | `/me` | Bearer | Current user |

### Feed — `/api/v1/posts`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/` | Bearer | Cursor-paginated feed, scoped to the caller's university. `?limit=&cursor=&category=&authorId=` |
| `POST` | `/` | Bearer + verified | Text + category only |
| `GET` | `/:id` | Bearer | Post detail |
| `DELETE` | `/:id` | Bearer (author) | Soft delete |
| `GET` | `/:id/comments` | Bearer | Cursor-paginated, oldest first, flat |
| `POST` | `/:id/comments` | Bearer + verified | Flat comment |
| `DELETE` | `/api/v1/comments/:id` | Bearer (author) | Soft delete |

### Reference — `/api/v1`

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/universities` | — | Seeded universities with departments (signup form needs this) |
| `GET` | `/universities/:id/departments` | — | Departments for one university |
| `GET` | `/meta/categories` | — | Post category enum |
| `GET` | `/health` | — | Liveness + database probe (not under the API prefix) |

## Verification model

`resolveVerification()` in `src/services/verification.service.ts` is the single decision point,
and both the OTP path and the Google path funnel through it:

- email domain in `universities.emailDomains` → `VERIFIED_STUDENT`
- email domain in `universities.facultyEmailDomains` → `VERIFIED_FACULTY`
- anything else → `PENDING_MANUAL_VERIFICATION`, attached to the seeded `UNAFFILIATED`
  placeholder university (because `users.universityId` is NOT NULL)

Signing in with a personal Gmail account therefore cannot shortcut into a verified state.
Unverified users can read their feed but cannot post or comment (`requireVerified`).

## Tokens

- **Access token** — JWT, 15 min, `Authorization: Bearer`. Carries id/email/role/status.
- **Refresh token** — opaque 48-byte random string. Only its SHA-256 hash is stored, so the
  database is the source of truth and logout is real.
- Rotation on every refresh. Presenting an already-rotated token means a replay, so the
  entire token family is revoked and the user must sign in again.

## Out of scope in this build

Messaging, projects/hackathons, clubs/events, mentorship, resource vault, opportunity board,
notifications, AI features, moderation/admin, realtime, **file/image/video upload**, nested
comment replies, and password login (this app is OTP + Google only).
