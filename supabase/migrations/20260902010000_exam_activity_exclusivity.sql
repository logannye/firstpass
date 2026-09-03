-- Serialize cross-table starts per user. Route-level checks make ordinary
-- requests friendly, but only a transaction-scoped lock closes the race where
-- Study Mode and Exam Mode are started concurrently in separate tabs.

create or replace function reject_study_block_during_exam()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'active' and new.mode = 'study' then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 1398030672));
    if exists (
      select 1 from exam_sessions
      where user_id = new.user_id and status in ('tutorial','block','break')
    ) then
      raise exception 'active Exam Mode session exists' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function reject_exam_session_during_study()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('tutorial','block','break') then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 1398030672));
    if exists (
      select 1 from blocks
      where user_id = new.user_id and status = 'active' and mode = 'study'
    ) then
      raise exception 'active Study Mode block exists' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists blocks_reject_study_during_exam on blocks;
create trigger blocks_reject_study_during_exam
before insert or update of user_id, status, mode on blocks
for each row execute function reject_study_block_during_exam();

drop trigger if exists sessions_reject_exam_during_study on exam_sessions;
create trigger sessions_reject_exam_during_study
before insert or update of user_id, status on exam_sessions
for each row execute function reject_exam_session_during_study();
