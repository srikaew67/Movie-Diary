-- Movie Diary — initial schema, RLS policies, and private storage bucket.
-- Spec: docs/superpowers/specs/2026-12-04-movie-diary-design.md §5.2
--
-- All seven application tables enable Row Level Security. Every operation is
-- limited to users present in public.allowed_users via public.is_allowed_user().
-- The helper is SECURITY DEFINER with a pinned search_path so the allowlist
-- lookup cannot recurse through allowed_users' own RLS policies.

-- ---------------------------------------------------------------------------
-- 1. Allowlist
-- ---------------------------------------------------------------------------

create table public.allowed_users (
  email text primary key,
  role text not null check (role in ('owner', 'partner')),
  created_at timestamptz not null default now()
);

alter table public.allowed_users enable row level security;

-- SECURITY DEFINER: runs as the migration owner (postgres), so reading
-- allowed_users inside this function bypasses allowed_users RLS and avoids
-- infinite recursion. The pinned search_path prevents object shadowing.
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_users
    where auth.jwt() ->> 'email' is not null
      and lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

revoke all on function public.is_allowed_user() from public;
grant execute on function public.is_allowed_user() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. App tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  accent_color text,
  created_at timestamptz not null default now()
);

create table public.movies (
  id uuid primary key default gen_random_uuid(),
  tmdb_id integer unique,
  title text not null,
  original_title text,
  year integer,
  runtime_min integer,
  genres text[],
  overview text,
  poster_path text,
  poster_storage_path text,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies (id) on delete cascade,
  watched_on date not null,
  watched_where text,
  occasion text,
  shared_note text,
  blind_rating boolean not null default false,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  score numeric(3, 1) not null
    check (score >= 0 and score <= 10 and mod(score * 10, 5) = 0),
  note text,
  updated_at timestamptz not null default now(),
  unique (entry_id, user_id)
);

create table public.entry_photos (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  storage_path text not null,
  caption text,
  created_at timestamptz not null default now()
);

create table public.watchlist (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies (id) on delete cascade,
  added_by uuid not null references public.profiles (id) on delete cascade,
  note text,
  watched_entry_id uuid references public.entries (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.movies enable row level security;
alter table public.entries enable row level security;
alter table public.ratings enable row level security;
alter table public.entry_photos enable row level security;
alter table public.watchlist enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Indexes
-- ---------------------------------------------------------------------------

create index entries_watched_on_idx on public.entries (watched_on desc);
create index entries_movie_id_idx on public.entries (movie_id);
create index ratings_entry_id_idx on public.ratings (entry_id);
create index ratings_user_id_idx on public.ratings (user_id);
create index entry_photos_entry_id_idx on public.entry_photos (entry_id);
create index watchlist_movie_id_idx on public.watchlist (movie_id);

-- ---------------------------------------------------------------------------
-- 4. RLS policies
-- ---------------------------------------------------------------------------
-- The policies target `authenticated`; anonymous requests match no policy and
-- therefore read zero rows / receive an RLS denial on writes.

-- allowed_users: spec requires the same is_allowed_user() gate on all CRUD.
create policy allowed_users_select on public.allowed_users
  for select to authenticated
  using (public.is_allowed_user());

create policy allowed_users_insert on public.allowed_users
  for insert to authenticated
  with check (public.is_allowed_user());

create policy allowed_users_update on public.allowed_users
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy allowed_users_delete on public.allowed_users
  for delete to authenticated
  using (public.is_allowed_user());

-- profiles: reads/writes require the allowlist; updates are self-only.
create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_allowed_user());

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (public.is_allowed_user());

create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_allowed_user() and id = auth.uid())
  with check (public.is_allowed_user() and id = auth.uid());

create policy profiles_delete on public.profiles
  for delete to authenticated
  using (public.is_allowed_user());

-- movies: any allowed user may manage the shared catalog.
create policy movies_select on public.movies
  for select to authenticated
  using (public.is_allowed_user());

create policy movies_insert on public.movies
  for insert to authenticated
  with check (public.is_allowed_user());

create policy movies_update on public.movies
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy movies_delete on public.movies
  for delete to authenticated
  using (public.is_allowed_user());

-- entries: any allowed user may manage the shared diary.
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

-- ratings: readable by both allowed users; writes are self-only.
create policy ratings_select on public.ratings
  for select to authenticated
  using (public.is_allowed_user());

create policy ratings_insert on public.ratings
  for insert to authenticated
  with check (public.is_allowed_user() and user_id = auth.uid());

create policy ratings_update on public.ratings
  for update to authenticated
  using (public.is_allowed_user() and user_id = auth.uid())
  with check (public.is_allowed_user() and user_id = auth.uid());

create policy ratings_delete on public.ratings
  for delete to authenticated
  using (public.is_allowed_user() and user_id = auth.uid());

-- entry_photos: shared diary photos.
create policy entry_photos_select on public.entry_photos
  for select to authenticated
  using (public.is_allowed_user());

create policy entry_photos_insert on public.entry_photos
  for insert to authenticated
  with check (public.is_allowed_user());

create policy entry_photos_update on public.entry_photos
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy entry_photos_delete on public.entry_photos
  for delete to authenticated
  using (public.is_allowed_user());

-- watchlist: shared watchlist.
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

-- ---------------------------------------------------------------------------
-- 5. Private storage bucket + policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('diary-media', 'diary-media', false)
on conflict (id) do nothing;

create policy diary_media_select on storage.objects
  for select to authenticated
  using (bucket_id = 'diary-media' and public.is_allowed_user());

create policy diary_media_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'diary-media' and public.is_allowed_user());

create policy diary_media_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'diary-media' and public.is_allowed_user());

-- ---------------------------------------------------------------------------
-- 6. Explicit Data API grants (matching Supabase cloud defaults)
-- ---------------------------------------------------------------------------

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
