-- Star ratings for UniLearn's library (19 Oct 2026). A note or past paper can now be rated
-- 1-5 by any member, from the detail sheet that opens when its card is tapped.
--
-- Why a Postgres table for data about Mongo documents: neither half of the library is in
-- Postgres. The Exclutch archive belongs to another project and is read-only by instruction,
-- so a rating cannot be stored beside the document it rates; our own uploads cluster is a
-- separate Mongo that an outage can take away entirely. Keying by (source, documentId)
-- instead of a foreign key puts both halves in one table, lets one query rate a whole shelf,
-- and makes "one rating per member per document" a primary key rather than a convention.
--
-- Rollback: rollback.sql in this folder.

-- CreateEnum
CREATE TYPE "LibrarySource" AS ENUM ('EXCLUTCH', 'UPLOAD');

-- CreateTable
CREATE TABLE "library_ratings" (
    "source" "LibrarySource" NOT NULL,
    "documentId" VARCHAR(64) NOT NULL,
    "userId" UUID NOT NULL,
    "stars" SMALLINT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_ratings_pkey" PRIMARY KEY ("source", "documentId", "userId")
);

-- A rating outside 1-5 is a bug, not a user choice: refused by the database as well as by
-- the request schema, so no code path can write a 0 or a 6.
ALTER TABLE "library_ratings" ADD CONSTRAINT "library_ratings_stars_range_check"
  CHECK ("stars" BETWEEN 1 AND 5);

-- The average and the count for one document, and for every card on a shelf in one query.
CREATE INDEX "library_ratings_source_documentId_idx" ON "library_ratings"("source", "documentId");
CREATE INDEX "library_ratings_userId_idx" ON "library_ratings"("userId");

-- A member who deletes their account takes their ratings with them.
ALTER TABLE "library_ratings" ADD CONSTRAINT "library_ratings_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
