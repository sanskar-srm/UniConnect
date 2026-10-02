-- Undo 20261003000000_admin_removal. Posts removed by an admin become normal posts again;
-- run only together with reverting the code that reads the column.
ALTER TABLE "posts" DROP COLUMN IF EXISTS "removedByAdminAt";
