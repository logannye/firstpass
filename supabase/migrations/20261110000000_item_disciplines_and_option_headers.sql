-- Two item fields the bank now carries (data/questions.js is canonical; this
-- table is derived from it by tools/seed-items.mjs).
--
-- disciplines     the published Step 1 discipline rows an item is classified
--                 to (reference/step1-specifications.json `disciplines`). An
--                 item may carry several, or none: the biostatistics items
--                 belong to no row of that table. Never sent to the browser.
-- option_headers  column headings for items whose options are combinations of
--                 changes ("arrow tables"); each option then carries `cells`
--                 inside the existing `options` jsonb.
--
-- Apply this BEFORE re-seeding: the seed tool writes both columns.
alter table items add column if not exists disciplines text[] not null default '{}';
alter table items add column if not exists option_headers jsonb;
