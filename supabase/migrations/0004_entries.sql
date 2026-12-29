-- Shared diary watch entries.
-- Watch dates are stored as SQL DATE values to preserve calendar days across timezones.

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies (id) on delete cascade,
  watched_on date not null,
  watched_where text,
  occasion text,
  shared_note text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index entries_watched_on_idx on public.entries (watched_on desc);
create index entries_movie_id_idx on public.entries (movie_id);
create index entries_watched_created_idx on public.entries (watched_on desc, created_at desc);

alter table public.entries enable row level security;

create policy entries_select on public.entries
  for select to authenticated
  using (public.is_allowed_user());

create policy entries_insert on public.entries
  for insert to authenticated
  with check (public.is_allowed_user());

create policy entries_update on public.entries
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy entries_delete on public.entries
  for delete to authenticated
  using (public.is_allowed_user());

grant select, insert, update, delete on table public.entries to authenticated;
grant select on table public.entries to anon;
