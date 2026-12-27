-- Shared word libraries are deliberately separate from each user's private library.
-- This prevents a public library from being accidentally overwritten by save_library().
create table public.shared_libraries (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  visibility text not null check (visibility in ('public','official')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(trim(name)) > 0)
);

create table public.shared_words (
  library_id uuid not null references public.shared_libraries(id) on delete cascade,
  id uuid not null,
  word text not null,
  meaning text not null,
  pos text not null,
  kk text not null default '',
  primary key (library_id, id),
  check (length(trim(word)) > 0)
);

-- Official publishing is controlled by a server-side allowlist. Add the owner's
-- auth.users id here after the first account is ready; never trust a frontend flag.
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.shared_libraries enable row level security;
alter table public.shared_words enable row level security;
alter table public.admin_users enable row level security;
revoke all on public.shared_libraries, public.shared_words, public.admin_users from anon, authenticated;
grant select on public.shared_libraries, public.shared_words to anon, authenticated;

create policy shared_library_read on public.shared_libraries for select
  to anon, authenticated using (visibility in ('public','official'));
create policy shared_library_owner_write on public.shared_libraries for all
  to authenticated using (owner_id = (select auth.uid()) and visibility = 'public')
  with check (owner_id = (select auth.uid()) and visibility = 'public');
create policy shared_library_admin_write on public.shared_libraries for all
  to authenticated using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())) and visibility = 'official');

create policy shared_words_read on public.shared_words for select
  to anon, authenticated using (exists (
    select 1 from public.shared_libraries l
    where l.id = library_id and l.visibility in ('public','official')
  ));
create policy shared_words_owner_write on public.shared_words for all
  to authenticated using (exists (
    select 1 from public.shared_libraries l
    where l.id = library_id and l.owner_id = (select auth.uid()) and l.visibility = 'public'
  )) with check (exists (
    select 1 from public.shared_libraries l
    where l.id = library_id and l.owner_id = (select auth.uid()) and l.visibility = 'public'
  ));
create policy shared_words_admin_write on public.shared_words for all
  to authenticated using (exists (
    select 1 from public.shared_libraries l join public.admin_users a on a.user_id = (select auth.uid())
    where l.id = library_id and l.visibility = 'official'
  )) with check (exists (
    select 1 from public.shared_libraries l join public.admin_users a on a.user_id = (select auth.uid())
    where l.id = library_id and l.visibility = 'official'
  ));

create or replace function public.read_shared_libraries() returns jsonb
language sql stable security invoker set search_path = '' as $$
select coalesce(jsonb_agg(jsonb_build_object(
  'id', l.id, 'name', l.name, 'visibility', l.visibility,
  'owner_id', l.owner_id, 'created_at', l.created_at,
  'words', coalesce((select jsonb_agg(to_jsonb(w) - 'library_id') from public.shared_words w where w.library_id = l.id), '[]'::jsonb)
) order by l.created_at desc), '[]'::jsonb)
from public.shared_libraries l
where l.visibility in ('public','official');
$$;

create or replace function public.publish_shared_library(
  library_id uuid, library_name text, library_visibility text, library_words jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); is_admin boolean;
begin
  if uid is null then raise exception 'login_required'; end if;
  is_admin := exists (select 1 from public.admin_users where user_id = uid);
  if library_visibility not in ('public','official') then raise exception 'invalid_visibility'; end if;
  if library_visibility = 'official' and not is_admin then raise exception 'admin_required'; end if;
  insert into public.shared_libraries(id, owner_id, name, visibility)
    values (library_id, uid, trim(library_name), library_visibility)
    on conflict (id) do update set name = excluded.name, visibility = excluded.visibility, updated_at = now()
    where shared_libraries.owner_id = uid or is_admin;
  if not found then raise exception 'not_allowed'; end if;
  delete from public.shared_words where shared_words.library_id = publish_shared_library.library_id;
  insert into public.shared_words(library_id, id, word, meaning, pos, kk)
    select library_id, r.id, r.word, r.meaning, coalesce(r.pos,''), coalesce(r.kk,'')
    from jsonb_to_recordset(library_words) as r(id uuid, word text, meaning text, pos text, kk text);
  return library_id;
end $$;

create or replace function public.delete_shared_library(library_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shared_libraries l where l.id = delete_shared_library.library_id
    and (l.owner_id = auth.uid() or exists (select 1 from public.admin_users a where a.user_id = auth.uid())))
  then raise exception 'not_allowed'; end if;
  delete from public.shared_libraries where id = delete_shared_library.library_id;
end $$;

revoke all on function public.read_shared_libraries(), public.publish_shared_library(uuid,text,text,jsonb), public.delete_shared_library(uuid) from public, anon;
grant execute on function public.read_shared_libraries() to anon, authenticated;
grant execute on function public.publish_shared_library(uuid,text,text,jsonb), public.delete_shared_library(uuid) to authenticated;
