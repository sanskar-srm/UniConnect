/**
 * Deletes accounts created by `npm run smoke` / `npm run smoke:chat` and everything they own.
 * Safe to run any time: it only matches the smoke-test email pattern.
 *
 * Usage: node scripts/clean-test-data.cjs [--also <email>]
 */
require('dotenv/config');
const { Client } = require('pg');

(async () => {
  const extra = [];
  for (let i = 0; i < process.argv.length; i += 1) {
    if (process.argv[i] === '--also' && process.argv[i + 1]) extra.push(process.argv[i + 1]);
  }

  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();

  const { rows } = await client.query(
    `SELECT id, email FROM users
      WHERE email LIKE 'smoke.student.%' OR email LIKE 'smoke.outsider.%' OR email = ANY($1::text[])`,
    [extra],
  );

  if (rows.length === 0) {
    console.log('No test accounts found.');
  } else {
    const ids = rows.map((r) => r.id);
    const posts = await client.query('DELETE FROM posts WHERE "authorId" = ANY($1::uuid[])', [ids]);
    const comments = await client.query('DELETE FROM comments WHERE "authorId" = ANY($1::uuid[])', [ids]);
    await client.query('DELETE FROM otp_codes WHERE email = ANY($1::text[])', [rows.map((r) => r.email)]);
    // Deletion requests outlive their user on purpose (SET NULL); test ones go with the account.
    await client.query('DELETE FROM deletion_requests WHERE "userId" = ANY($1::uuid[])', [ids]);
    // Memberships, messages and message requests cascade with the user rows.
    const users = await client.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids]);
    // A conversation whose every member was a test account is left with no members at all.
    const conversations = await client.query(
      `DELETE FROM conversations c
        WHERE NOT EXISTS (SELECT 1 FROM conversation_members m WHERE m."conversationId" = c.id)`,
    );

    rows.forEach((r) => console.log('  removed', r.email));
    console.log(
      `Deleted ${users.rowCount} user(s), ${posts.rowCount} post(s), ${comments.rowCount} comment(s), ` +
        `${conversations.rowCount} orphaned conversation(s).`,
    );
  }

  const remaining = await client.query('SELECT count(*)::int AS n FROM users');
  const remainingPosts = await client.query('SELECT count(*)::int AS n FROM posts');
  console.log(`Remaining: ${remaining.rows[0].n} user(s), ${remainingPosts.rows[0].n} post(s).`);

  await client.end();
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
