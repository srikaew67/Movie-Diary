-- Add media_type ('movie' | 'tv') to public.movies so TMDB movies and TV series
-- can share the catalog cleanly without tmdb_id collisions.

alter table public.movies
  add column if not exists media_type text not null default 'movie';

alter table public.movies
  drop constraint if exists movies_media_type_check;

alter table public.movies
  add constraint movies_media_type_check
  check (media_type in ('movie', 'tv'));

alter table public.movies
  drop constraint if exists movies_tmdb_id_key;

alter table public.movies
  drop constraint if exists movies_media_type_tmdb_id_key;

alter table public.movies
  add constraint movies_media_type_tmdb_id_key
  unique (media_type, tmdb_id);
