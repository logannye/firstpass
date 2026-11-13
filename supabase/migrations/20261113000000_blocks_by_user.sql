-- Every reading of one student's blocks filters on user_id: the exam-day
-- report's count of repeats, and the dashboard's figures. The only index on
-- that column so far holds open blocks alone (blocks_one_active_per_user), so
-- those readings scan the table. This one holds every block, in the order the
-- readers ask for them.
--
-- The table is small when this is written, so a plain "create index" holds its
-- lock for an instant. On a large table, build it with "concurrently" outside
-- a migration's transaction instead.
create index if not exists blocks_user_started on blocks (user_id, started_at);
