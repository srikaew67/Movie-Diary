-- Shared movie and TV series catalog cached from TMDB or added manually.
-- Identified uniquely by (media_type, tmdb_id) when sourced from TMDB.

create table public.movies (
  id uuid primary key default gen_random_uuid(),
  tmdb_id integer,
  media_type text not null default 'movie',
  title text not null,
  original_title text,
  year integer,
  runtime_min integer,
  genres text[],
  overview text,
  poster_path text,
  poster_storage_path text,
  imdb_id text,
  tmdb_rating numeric(3, 1)
    check (tmdb_rating is null or (tmdb_rating >= 0 and tmdb_rating <= 10)),
  created_at timestamptz not null default now(),
  constraint movies_media_type_check check (media_type in ('movie', 'tv')),
  constraint movies_media_type_tmdb_id_key unique (media_type, tmdb_id)
);

create index movies_genres_gin_idx on public.movies using gin (genres);

alter table public.movies enable row level security;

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

grant select, insert, update, delete on table public.movies to authenticated;
grant select on table public.movies to anon;
