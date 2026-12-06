-- Cache IMDb identifier (for outbound IMDb link) and TMDB community rating (0.0-10.0)
-- on movies so repeated diary/watchlist views read directly from Postgres.

alter table public.movies
  add column if not exists imdb_id text,
  add column if not exists tmdb_rating numeric(3, 1)
    check (tmdb_rating is null or (tmdb_rating >= 0 and tmdb_rating <= 10));
