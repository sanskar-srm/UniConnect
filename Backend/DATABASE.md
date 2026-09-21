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
npx prisma migrate diff \
  --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migrations/<timestamp>_<name>/migration.sql

# 2. Apply it statement by statement (resumable, tolerates dropped connections):
npm run db:apply prisma/migrations/<timestamp>_<name>/migration.sql

# 3. Record it in _prisma_migrations (what `migrate resolve --applied` would do):
npm run db:record

# 4. Regenerate the client:
npm run prisma:generate
```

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
| Departments | CSE, ECE, IT, MECH |
| Placeholder | `UNAFFILIATED` — holds anyone whose domain does not match, since `users.universityId` is NOT NULL |

Change any of these with the `SEED_*` variables in `.env`, then re-run `npm run db:seed`
(every write is an upsert, so it is safe to repeat).

## RLS status

All 7 tables have row level security enabled with **zero policies**, which denies everything
to any role that does not bypass RLS. `otp_codes` and `refresh_tokens` additionally use
`FORCE ROW LEVEL SECURITY`. Verified by assuming the `anon` role and querying:
`permission denied for table users`. The API is unaffected — it connects as the owner role.
Express remains the actual authorization boundary; this is defense in depth against a leaked
Supabase anon key.
