-- Notifications for everything (13 Oct 2026): eight Activity row types (comments, discussion
-- replies, upranks, poll votes / quiz answers, meetup joins, declined join requests, members
-- leaving a team, admin removal) and a "comments" push category. Purely additive.
-- The new enum values are not used in this file (PostgreSQL refuses that in the same transaction).
-- Rollback: rollback.sql in this folder.

ALTER TYPE "NotificationType" ADD VALUE 'POST_COMMENTED';
ALTER TYPE "NotificationType" ADD VALUE 'DISCUSSION_REPLY';
ALTER TYPE "NotificationType" ADD VALUE 'POST_UPRANKED';
ALTER TYPE "NotificationType" ADD VALUE 'POLL_VOTED';
ALTER TYPE "NotificationType" ADD VALUE 'MEETUP_JOINED';
ALTER TYPE "NotificationType" ADD VALUE 'JOIN_DECLINED';
ALTER TYPE "NotificationType" ADD VALUE 'TEAM_MEMBER_LEFT';
ALTER TYPE "NotificationType" ADD VALUE 'POST_REMOVED';

-- AlterTable
ALTER TABLE "notification_preferences" ADD COLUMN     "comments" BOOLEAN NOT NULL DEFAULT true;

