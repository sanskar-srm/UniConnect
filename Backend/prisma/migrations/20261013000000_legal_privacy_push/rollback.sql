-- Rollback for 20261013000000_legal_privacy_push. Drops the four new tables (consent records,
-- deletion requests, push tokens, preferences) - export deletion_requests first if any exist,
-- they are the record of users' requests. OtpPurpose 'REAUTH' cannot be dropped from the enum
-- in PostgreSQL; unconsumed REAUTH codes are deleted instead and the value stays unused.
-- Then: delete the migration's _prisma_migrations row, revert schema.prisma, npm run prisma:generate.

DROP TABLE IF EXISTS "notification_preferences";
DROP TABLE IF EXISTS "push_tokens";
DROP TABLE IF EXISTS "deletion_requests";
DROP TRIGGER IF EXISTS user_consents_immutable ON "user_consents";
DROP TABLE IF EXISTS "user_consents";
DROP FUNCTION IF EXISTS user_consents_immutable();
DROP TYPE IF EXISTS "PushPlatform";
DROP TYPE IF EXISTS "ConsentSource";
DROP TYPE IF EXISTS "DeletionRequestStatus";
DELETE FROM "otp_codes" WHERE "purpose" = 'REAUTH';
