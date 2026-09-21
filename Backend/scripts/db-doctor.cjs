/**
 * Connectivity probe for both connection strings. Run this first whenever the API or a
 * migration cannot reach Postgres - it separates "wrong credentials" from "this pooler
 * port is unusable from here".
 *
 * Usage: node scripts/db-doctor.cjs
 */
require('dotenv/config');
const { Client } = require('pg');

async function probe(label, connectionString) {
  if (!connectionString) {
    console.log(`${label.padEnd(12)} : not set`);
    return;
  }

  const url = new URL(connectionString);
  const target = `${url.hostname}:${url.port || 5432}`;
  const started = Date.now();

  const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 });

  try {
    await client.connect();
    const result = await client.query(
      'SELECT current_database() AS db, current_user AS usr, version() AS version',
    );
    const row = result.rows[0];
    console.log(`${label.padEnd(12)} : OK  ${target}  (${Date.now() - started}ms)`);
    console.log(`${''.padEnd(12)}   db=${row.db} user=${row.usr}`);
    console.log(`${''.padEnd(12)}   ${row.version.split(' ').slice(0, 2).join(' ')}`);

    // A second query on the same connection: catches pooler setups that accept a
    // connection then drop it immediately.
    await client.query('SELECT 1');
    console.log(`${''.padEnd(12)}   connection survives a second query`);
  } catch (error) {
    console.log(`${label.padEnd(12)} : FAIL ${target}`);
    console.log(`${''.padEnd(12)}   ${error.code ?? ''} ${error.message}`);
  } finally {
    await client.end().catch(() => {});
  }
}

(async () => {
  console.log('Probing database connections\n');
  await probe('DATABASE_URL', process.env.DATABASE_URL);
  console.log('');
  await probe('DIRECT_URL', process.env.DIRECT_URL);
})();
