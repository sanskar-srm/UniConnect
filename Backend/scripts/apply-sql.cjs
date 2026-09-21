/**
 * Statement-by-statement SQL applier for pooled hosted Postgres (Supabase).
 *
 * `prisma migrate deploy` sends a migration as one long unit of work. Supabase's pooler
 * drops that connection partway through a large DDL batch (P1017), leaving the schema
 * half-applied and the migration marked failed. This runner instead:
 *   - splits the file into individual statements,
 *   - runs them one at a time on a fresh connection,
 *   - treats "already exists" as success, so it is safe to re-run after a drop,
 *   - reconnects and continues if the pooler hangs up mid-file.
 *
 * Usage: node scripts/apply-sql.cjs <path-to.sql> [--whole]
 *        --whole sends the file as a single statement (needed for DO $$ ... $$ blocks).
 */
require('dotenv/config');
const fs = require('fs');
const { Client } = require('pg');

const IGNORABLE = new Set([
  '42P07', // duplicate_table / duplicate index
  '42710', // duplicate_object (constraint, type)
  '42P06', // duplicate_schema
  '42701', // duplicate_column
]);

const CONNECTION_LOST = new Set(['57P01', '08006', '08003', 'XX000']);

function splitStatements(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.replace(/^\s*(--[^\n]*\n)*/g, '').trim())
    .filter((statement) => statement.length > 0);
}

async function connect() {
  const client = new Client({
    connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
    statement_timeout: 60_000,
  });
  await client.connect();
  return client;
}

async function main() {
  const file = process.argv[2];
  const whole = process.argv.includes('--whole');

  if (!file) {
    console.error('usage: node scripts/apply-sql.cjs <file.sql> [--whole]');
    process.exit(1);
  }

  const sql = fs.readFileSync(file, 'utf8');
  const statements = whole ? [sql] : splitStatements(sql);

  console.log(`Applying ${statements.length} statement(s) from ${file}`);

  let client = await connect();
  let applied = 0;
  let skipped = 0;

  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index];
    const label = statement.replace(/\s+/g, ' ').slice(0, 72);

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        await client.query(statement);
        applied += 1;
        break;
      } catch (error) {
        if (IGNORABLE.has(error.code)) {
          skipped += 1;
          break;
        }

        const lost = CONNECTION_LOST.has(error.code) || /terminat|closed|ECONNRESET/i.test(error.message);
        if (lost && attempt < 3) {
          console.log(`  reconnecting (statement ${index + 1}, attempt ${attempt})...`);
          try {
            await client.end();
          } catch {
            /* already gone */
          }
          client = await connect();
          continue;
        }

        console.error(`\nFAILED at statement ${index + 1}: ${label}`);
        console.error(`  ${error.code ?? ''} ${error.message}`);
        await client.end().catch(() => {});
        process.exit(1);
      }
    }
  }

  await client.end();
  console.log(`Done: ${applied} applied, ${skipped} already present.`);
}

main().catch((error) => {
  console.error('Unexpected failure:', error.message);
  process.exit(1);
});
