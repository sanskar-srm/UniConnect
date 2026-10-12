-- Rollback for 20261013120000_notify_everything. PostgreSQL cannot drop enum values; the rows that
-- use them are deleted instead and the values stay unused. Then: delete the migration's
-- _prisma_migrations row, revert schema.prisma, npm run prisma:generate.

DELETE FROM "notifications" WHERE "type" IN ('POST_COMMENTED', 'DISCUSSION_REPLY', 'POST_UPRANKED',
  'POLL_VOTED', 'MEETUP_JOINED', 'JOIN_DECLINED', 'TEAM_MEMBER_LEFT', 'POST_REMOVED');
ALTER TABLE "notification_preferences" DROP COLUMN IF EXISTS "comments";
