-- All identifiers supplied by clients are scoped to the authenticated owner.
create table public.user_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0,
  preferences jsonb not null default '{"theme":"light","layout":"grid","threshold":3}'
);

create table public.folders (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  name text not null,
  parent uuid,
  primary key (owner_id, id),
  foreign key (owner_id, parent) references public.folders(owner_id, id) deferrable initially deferred,
  check (length(trim(name)) > 0)
);

create table public.word_sets (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  name text not null,
  parent uuid,
  primary key (owner_id, id),
  foreign key (owner_id, parent) references public.folders(owner_id, id) deferrable initially deferred,
  check (length(trim(name)) > 0)
);

create table public.words (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  word text not null,
  meaning text not null,
  pos text not null,
  kk text not null,
  primary key (owner_id, id),
  check (length(trim(word)) > 0)
);

create table public.set_words (
  owner_id uuid not null references auth.users(id) on delete cascade,
  set_id uuid not null,
  word_id uuid not null,
  primary key (owner_id, set_id, word_id),
  foreign key (owner_id, set_id) references public.word_sets(owner_id, id) deferrable initially deferred,
  foreign key (owner_id, word_id) references public.words(owner_id, id) deferrable initially deferred
);

create table public.item_tags (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  labels text[] not null,
  primary key (owner_id, id)
);

create table public.word_familiarity (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  level integer not null,
  primary key (owner_id, id),
  foreign key (owner_id, id) references public.words(owner_id, id) deferrable initially deferred,
  check (level between 0 and 2)
);

create table public.word_stats (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  right_count integer not null,
  wrong_count integer not null,
  streak integer not null,
  mistake boolean not null,
  primary key (owner_id, id),
  foreign key (owner_id, id) references public.words(owner_id, id) deferrable initially deferred,
  check (right_count >= 0 and wrong_count >= 0 and streak >= 0)
);

create table public.practice_sessions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  mode text not null,
  scope text not null,
  date timestamptz not null,
  scoring boolean not null,
  wpm numeric,
  accuracy numeric,
  primary key (owner_id, id)
);

create table public.practice_answers (
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  position integer not null,
  snapshot jsonb not null,
  primary key (owner_id, session_id, position),
  foreign key (owner_id, session_id) references public.practice_sessions(owner_id, id) deferrable initially deferred,
  check (position >= 0)
);

alter table public.user_settings enable row level security;

revoke all on public.user_settings from anon, authenticated;

grant select on public.user_settings to authenticated;

create policy owner_reads on public.user_settings for select to authenticated using (owner_id = (select auth.uid()));

alter table public.folders enable row level security;

revoke all on public.folders from anon, authenticated;

grant select on public.folders to authenticated;

create policy owner_reads on public.folders for select to authenticated using (owner_id = (select auth.uid()));

alter table public.word_sets enable row level security;

revoke all on public.word_sets from anon, authenticated;

grant select on public.word_sets to authenticated;

create policy owner_reads on public.word_sets for select to authenticated using (owner_id = (select auth.uid()));

alter table public.words enable row level security;

revoke all on public.words from anon, authenticated;

grant select on public.words to authenticated;

create policy owner_reads on public.words for select to authenticated using (owner_id = (select auth.uid()));

alter table public.set_words enable row level security;

revoke all on public.set_words from anon, authenticated;

grant select on public.set_words to authenticated;

create policy owner_reads on public.set_words for select to authenticated using (owner_id = (select auth.uid()));

alter table public.item_tags enable row level security;

revoke all on public.item_tags from anon, authenticated;

grant select on public.item_tags to authenticated;

create policy owner_reads on public.item_tags for select to authenticated using (owner_id = (select auth.uid()));

alter table public.word_familiarity enable row level security;

revoke all on public.word_familiarity from anon, authenticated;

grant select on public.word_familiarity to authenticated;

create policy owner_reads on public.word_familiarity for select to authenticated using (owner_id = (select auth.uid()));

alter table public.word_stats enable row level security;

revoke all on public.word_stats from anon, authenticated;

grant select on public.word_stats to authenticated;

create policy owner_reads on public.word_stats for select to authenticated using (owner_id = (select auth.uid()));

alter table public.practice_sessions enable row level security;

revoke all on public.practice_sessions from anon, authenticated;

grant select on public.practice_sessions to authenticated;

create policy owner_reads on public.practice_sessions for select to authenticated using (owner_id = (select auth.uid()));

alter table public.practice_answers enable row level security;

revoke all on public.practice_answers from anon, authenticated;

grant select on public.practice_answers to authenticated;

create policy owner_reads on public.practice_answers for select to authenticated using (owner_id = (select auth.uid()));

-- STABLE keeps settings and child records on one database snapshot.
create function public.read_library() returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object(
  'revision', coalesce((select revision from public.user_settings where owner_id = auth.uid()),0),
  'preferences', (select preferences from public.user_settings where owner_id = auth.uid()),

  'folders', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.folders t where owner_id = auth.uid()), '[]'::jsonb),
  'word_sets', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.word_sets t where owner_id = auth.uid()), '[]'::jsonb),
  'words', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.words t where owner_id = auth.uid()), '[]'::jsonb),
  'set_words', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.set_words t where owner_id = auth.uid()), '[]'::jsonb),
  'item_tags', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.item_tags t where owner_id = auth.uid()), '[]'::jsonb),
  'word_familiarity', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.word_familiarity t where owner_id = auth.uid()), '[]'::jsonb),
  'word_stats', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.word_stats t where owner_id = auth.uid()), '[]'::jsonb),
  'practice_sessions', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.practice_sessions t where owner_id = auth.uid()), '[]'::jsonb),
  'practice_answers', coalesce((select jsonb_agg(to_jsonb(t) - 'owner_id') from public.practice_answers t where owner_id = auth.uid()), '[]'::jsonb)
)
$$;

-- Serialize writes and reject stale changes from other devices.
create function public.save_library(expected_revision bigint, changes jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  current_revision bigint;
begin
  if uid is null then raise exception 'login_required'; end if;
  insert into public.user_settings(owner_id) values(uid) on conflict do nothing;
  select revision into current_revision from public.user_settings where owner_id = uid for update;
  if current_revision is distinct from expected_revision then raise exception 'revision_conflict'; end if;
  if changes ? 'preferences' then
    update public.user_settings set preferences = changes->'preferences' where owner_id = uid;
  end if;

  delete from public.folders t using jsonb_to_recordset(changes->'folders'->'remove') as r(id uuid, name text, parent uuid)
    where t.owner_id = uid and t.id = r.id;
  insert into public.folders(owner_id, id, name, parent)
    select uid, r.id, r.name, r.parent from jsonb_to_recordset(changes->'folders'->'put') as r(id uuid, name text, parent uuid)
    on conflict (owner_id, id) do update set name = excluded.name, parent = excluded.parent;

  delete from public.word_sets t using jsonb_to_recordset(changes->'word_sets'->'remove') as r(id uuid, name text, parent uuid)
    where t.owner_id = uid and t.id = r.id;
  insert into public.word_sets(owner_id, id, name, parent)
    select uid, r.id, r.name, r.parent from jsonb_to_recordset(changes->'word_sets'->'put') as r(id uuid, name text, parent uuid)
    on conflict (owner_id, id) do update set name = excluded.name, parent = excluded.parent;

  delete from public.words t using jsonb_to_recordset(changes->'words'->'remove') as r(id uuid, word text, meaning text, pos text, kk text)
    where t.owner_id = uid and t.id = r.id;
  insert into public.words(owner_id, id, word, meaning, pos, kk)
    select uid, r.id, r.word, r.meaning, r.pos, r.kk from jsonb_to_recordset(changes->'words'->'put') as r(id uuid, word text, meaning text, pos text, kk text)
    on conflict (owner_id, id) do update set word = excluded.word, meaning = excluded.meaning, pos = excluded.pos, kk = excluded.kk;

  delete from public.set_words t using jsonb_to_recordset(changes->'set_words'->'remove') as r(set_id uuid, word_id uuid)
    where t.owner_id = uid and t.set_id = r.set_id and t.word_id = r.word_id;
  insert into public.set_words(owner_id, set_id, word_id)
    select uid, r.set_id, r.word_id from jsonb_to_recordset(changes->'set_words'->'put') as r(set_id uuid, word_id uuid)
    on conflict (owner_id, set_id, word_id) do nothing;

  delete from public.item_tags t using jsonb_to_recordset(changes->'item_tags'->'remove') as r(id uuid, labels text[])
    where t.owner_id = uid and t.id = r.id;
  insert into public.item_tags(owner_id, id, labels)
    select uid, r.id, r.labels from jsonb_to_recordset(changes->'item_tags'->'put') as r(id uuid, labels text[])
    on conflict (owner_id, id) do update set labels = excluded.labels;

  delete from public.word_familiarity t using jsonb_to_recordset(changes->'word_familiarity'->'remove') as r(id uuid, level integer)
    where t.owner_id = uid and t.id = r.id;
  insert into public.word_familiarity(owner_id, id, level)
    select uid, r.id, r.level from jsonb_to_recordset(changes->'word_familiarity'->'put') as r(id uuid, level integer)
    on conflict (owner_id, id) do update set level = excluded.level;

  delete from public.word_stats t using jsonb_to_recordset(changes->'word_stats'->'remove') as r(id uuid, right_count integer, wrong_count integer, streak integer, mistake boolean)
    where t.owner_id = uid and t.id = r.id;
  insert into public.word_stats(owner_id, id, right_count, wrong_count, streak, mistake)
    select uid, r.id, r.right_count, r.wrong_count, r.streak, r.mistake from jsonb_to_recordset(changes->'word_stats'->'put') as r(id uuid, right_count integer, wrong_count integer, streak integer, mistake boolean)
    on conflict (owner_id, id) do update set right_count = excluded.right_count, wrong_count = excluded.wrong_count, streak = excluded.streak, mistake = excluded.mistake;

  delete from public.practice_sessions t using jsonb_to_recordset(changes->'practice_sessions'->'remove') as r(id uuid, mode text, scope text, date timestamptz, scoring boolean, wpm numeric, accuracy numeric)
    where t.owner_id = uid and t.id = r.id;
  insert into public.practice_sessions(owner_id, id, mode, scope, date, scoring, wpm, accuracy)
    select uid, r.id, r.mode, r.scope, r.date, r.scoring, r.wpm, r.accuracy from jsonb_to_recordset(changes->'practice_sessions'->'put') as r(id uuid, mode text, scope text, date timestamptz, scoring boolean, wpm numeric, accuracy numeric)
    on conflict (owner_id, id) do update set mode = excluded.mode, scope = excluded.scope, date = excluded.date, scoring = excluded.scoring, wpm = excluded.wpm, accuracy = excluded.accuracy;

  delete from public.practice_answers t using jsonb_to_recordset(changes->'practice_answers'->'remove') as r(session_id uuid, position integer, snapshot jsonb)
    where t.owner_id = uid and t.session_id = r.session_id and t.position = r.position;
  insert into public.practice_answers(owner_id, session_id, position, snapshot)
    select uid, r.session_id, r.position, r.snapshot from jsonb_to_recordset(changes->'practice_answers'->'put') as r(session_id uuid, position integer, snapshot jsonb)
    on conflict (owner_id, session_id, position) do update set snapshot = excluded.snapshot;

  if changes ? 'folders' and exists (
    with recursive ancestors(id,parent,path,cycle) as (
      select f.id,f.parent,array[f.id],false from public.folders f where f.owner_id = uid
      union all
      select f.id,f.parent,a.path || f.id,f.id = any(a.path)
      from ancestors a join public.folders f on f.owner_id = uid and f.id = a.parent where not a.cycle
    ) select 1 from ancestors where cycle
  ) then raise exception 'folder_cycle'; end if;
  update public.user_settings set revision = revision + 1 where owner_id = uid;
  return current_revision + 1;
end $$;
revoke all on function public.read_library(), public.save_library(bigint,jsonb) from public, anon;
grant execute on function public.read_library(), public.save_library(bigint,jsonb) to authenticated;
