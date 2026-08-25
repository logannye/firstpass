create table if not exists systems      (key text primary key, label text not null);
create table if not exists competencies (key text primary key, label text not null);

create table if not exists items (
  id          text primary key,
  system      text not null references systems(key),
  competency  text not null references competencies(key),
  stem        text not null,
  options     jsonb not null,
  answer      char(1) not null check (answer between 'A' and 'E'),
  media       jsonb,
  status      text not null default 'draft'
                check (status in ('draft','live','retired')),
  created_at  timestamptz not null default now()
);
create index if not exists items_live_idx on items (status) where status = 'live';

create table if not exists blocks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  size       int  not null check (size in (10,20,30,40)),
  seconds    int  not null,
  item_ids   text[] not null,
  status     text not null default 'active'
               check (status in ('active','ended','abandoned')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);
-- At most one active block per user. This is what makes POST /api/block
-- idempotent instead of racing two blocks into existence on a double-click.
create unique index if not exists blocks_one_active_per_user
  on blocks (user_id) where status = 'active';

create table if not exists responses (
  block_id   uuid not null references blocks(id) on delete cascade,
  item_id    text not null references items(id),
  chosen     char(1),
  marked     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (block_id, item_id)
);

alter table systems      enable row level security;
alter table competencies enable row level security;
alter table items        enable row level security;
alter table blocks       enable row level security;
alter table responses    enable row level security;

-- Published facts.
drop policy if exists systems_read on systems;
create policy systems_read on systems for select to anon, authenticated using (true);
drop policy if exists competencies_read on competencies;
create policy competencies_read on competencies for select to anon, authenticated using (true);

-- items: NO policy for anon or authenticated. Deliberate. The browser cannot
-- read this table by any query; items reach it only through /api/*, which uses
-- the service role and strips `answer`.

drop policy if exists blocks_own on blocks;
create policy blocks_own on blocks for select to authenticated using (user_id = auth.uid());

drop policy if exists responses_own on responses;
create policy responses_own on responses for select to authenticated
  using (exists (select 1 from blocks b where b.id = block_id and b.user_id = auth.uid()));
