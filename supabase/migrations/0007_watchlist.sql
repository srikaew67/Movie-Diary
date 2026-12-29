-- Shared watchlist items, optionally linked to a diary entry once watched.

create table public.watchlist (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies (id) on delete cascade,
  added_by uuid not null references public.profiles (id) on delete cascade,
  note text,
  watched_entry_id uuid references public.entries (id) on delete set null,
  created_at timestamptz not null default now()
);

create index watchlist_movie_id_idx on public.watchlist (movie_id);

alter table public.watchlist enable row level security;

create policy watchlist_select on public.watchlist
  for select to authenticated
  using (public.is_allowed_user());

create policy watchlist_insert on public.watchlist
  for insert to authenticated
  with check (public.is_allowed_user());

create policy watchlist_update on public.watchlist
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy watchlist_delete on public.watchlist
  for delete to authenticated
  using (public.is_allowed_user());

grant select, insert, update, delete on table public.watchlist to authenticated;
grant select on table public.watchlist to anon;
