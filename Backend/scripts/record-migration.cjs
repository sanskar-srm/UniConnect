/**
 * Marks a migration as applied in _prisma_migrations, the same bookkeeping
 * `prisma migrate resolve --applied` performs.
 *
 * Needed because Prisma's migration engine cannot keep a connection to Supabase's pooler
 * (P1017 / advisory-lock timeouts), while plain node-postgres can. The schema itself is
 * applied by scripts/apply-sql.cjs; this records that fact.
 *
 * Usage: node scripts/record-migration.cjs [migration_name]
 *        With no argument, records every folder in prisma/migrations.
 */
require('dotenv/config');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'prisma', 'migrations');

async function main() {
  const only = process.argv[2];

  const names = fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !only || name === only);

  if (names.length === 0) {
    console.error('No migrations found' + (only ? ` matching ${only}` : ''));
    process.exit(1);
  }

  const client = new Client({
    connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
  });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      id                      VARCHAR(36) PRIMARY KEY NOT NULL,
      checksum                VARCHAR(64) NOT NULL,
      finished_at             TIMESTAMPTZ,
      migration_name          VARCHAR(255) NOT NULL,
      logs                    TEXT,
      rolled_back_at          TIMESTAMPTZ,
      started_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
      applied_steps_count     INTEGER NOT NULL DEFAULT 0
    )
  `);

  for (const name of names) {
    const sqlPath = path.join(MIGRATIONS_DIR, name, 'migration.sql');
    if (!fs.existsSync(sqlPath)) continue;

    const checksum = crypto
      .createHash('sha256')
      .update(fs.readFileSync(sqlPath))
      .digest('hex');

    const existing = await client.query(
      'SELECT id FROM "_prisma_migrations" WHERE migration_name = $1',
      [name],
    );

    if (existing.rowCount > 0) {
      await client.query(
        `UPDATE "_prisma_migrations"
            SET finished_at = now(), rolled_back_at = NULL, logs = NULL,
                applied_steps_count = 1, checksum = $2
          WHERE migration_name = $1`,
        [name, checksum],
      );
      console.log(`updated  ${name}`);
    } else {
      await client.query(
        `INSERT INTO "_prisma_migrations"
           (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
         VALUES ($1, $2, now(), $3, NULL, NULL, now(), 1)`,
        [crypto.randomUUID(), checksum, name],
      );
      console.log(`recorded ${name}`);
    }
  }

  const rows = await client.query(
    'SELECT migration_name, finished_at IS NOT NULL AS done FROM "_prisma_migrations" ORDER BY started_at',
  );
  console.log('\nmigration state:');
  rows.rows.forEach((row) => console.log(`  ${row.done ? 'applied' : 'PENDING'}  ${row.migration_name}`));

  await client.end();
}

main().catch((error) => {
  console.error('Failed:', error.message);
  process.exit(1);
});
