-- Post-2026-05-14 Step 1 session envelope.  This is additive: existing
-- practice blocks remain mode='study' and keep their current API semantics.
create table if not exists exam_sessions (
  id                            uuid primary key default gen_random_uuid(),
  user_id                       uuid not null references auth.users(id) on delete cascade,
  status                        text not null default 'tutorial'
                                  check (status in ('tutorial','block','break','completed','abandoned')),
  block_count                   int not null default 14 check (block_count > 0),
  block_size                    int not null default 20 check (block_size between 1 and 20),
  block_seconds                 int not null default 1800 check (block_seconds > 0),
  day_seconds                   int not null default 28800 check (day_seconds > 0),
  tutorial_seconds              int not null default 300 check (tutorial_seconds between 0 and 300),
  current_block_index           int not null default 0 check (current_block_index between 0 and 14),
  completed_block_count         int not null default 0 check (completed_block_count between 0 and 14),
  -- Milliseconds avoid minting seconds through repeated round-up when unused
  -- tutorial/block time is credited to the shared break bank.
  break_milliseconds_remaining  bigint not null default 3300000
                                  check (break_milliseconds_remaining >= 0),
  started_at                    timestamptz not null default now(),
  day_deadline_at               timestamptz not null,
  phase_started_at              timestamptz not null,
  phase_deadline_at             timestamptz not null,
  ended_at                      timestamptz,
  version                       bigint not null default 0,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  check (completed_block_count <= current_block_index),
  check (day_deadline_at >= started_at),
  check (phase_deadline_at >= phase_started_at)
);

create unique index if not exists exam_sessions_one_active_per_user
  on exam_sessions (user_id)
  where status in ('tutorial','block','break');

alter table blocks add column if not exists mode text not null default 'study';
alter table blocks add column if not exists exam_session_id uuid references exam_sessions(id) on delete cascade;
alter table blocks add column if not exists block_index int;
alter table blocks add column if not exists deadline_at timestamptz;

do $$ begin
  alter table blocks add constraint blocks_mode_check check (mode in ('study','exam'));
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table blocks add constraint blocks_exam_shape_check check (
    (mode = 'study' and exam_session_id is null and block_index is null)
    or
    (mode = 'exam' and exam_session_id is not null and block_index between 1 and 14)
  );
exception when duplicate_object then null;
end $$;

create unique index if not exists blocks_one_per_exam_session_index
  on blocks (exam_session_id, block_index)
  where exam_session_id is not null;

-- Some official item formats have more than five options.  Keep the compact
-- one-character representation while allowing every Latin option label.
alter table items drop constraint if exists items_answer_check;
alter table items add constraint items_answer_check check (answer ~ '^[A-Z]$');
-- Structured prose/tables/charts are optional; legacy plain-text stems remain
-- valid and continue to render through the existing `stem` column.
alter table items add column if not exists stem_blocks jsonb;
do $$ begin
  alter table responses add constraint responses_chosen_check
    check (chosen is null or chosen ~ '^[A-Z]$');
exception when duplicate_object then null;
end $$;

alter table exam_sessions enable row level security;
drop policy if exists exam_sessions_own on exam_sessions;
create policy exam_sessions_own on exam_sessions for select to authenticated
  using (user_id = auth.uid());
