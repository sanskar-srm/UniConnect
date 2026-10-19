-- Rollback of 20261019000000_library_ratings. Drops every star rating members have given.
-- The library itself is untouched: nothing in Mongo refers to this table, and the detail
-- sheet simply shows no rating once the API stops reading it.

DROP TABLE IF EXISTS "library_ratings";
DROP TYPE IF EXISTS "LibrarySource";
