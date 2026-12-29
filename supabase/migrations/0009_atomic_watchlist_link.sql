create or replace function public.create_diary_entry_from_watchlist(
  p_movie_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
  p_blind_rating boolean,
  p_score numeric,
  p_rating_note text,
  p_photos jsonb,
  p_watchlist_id uuid
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  new_entry_id uuid;
  linked_watchlist_id uuid;
begin
  if p_watchlist_id is null then
    raise check_violation using message = 'Watchlist item ID is required.';
  end if;

  new_entry_id := public.create_diary_entry(
    p_movie_id,
    p_watched_on,
    p_watched_where,
    p_occasion,
    p_shared_note,
    p_blind_rating,
    p_score,
    p_rating_note,
    p_photos
  );

  update public.watchlist
  set watched_entry_id = new_entry_id
  where id = p_watchlist_id
    and movie_id = p_movie_id
    and watched_entry_id is null
  returning id into linked_watchlist_id;

  if linked_watchlist_id is null then
    raise exception 'Watchlist item is missing, does not match this movie, or is already linked.'
      using errcode = 'P0002';
  end if;

  return new_entry_id;
end;
$$;

revoke all on function public.create_diary_entry_from_watchlist(
  uuid, date, text, text, text, boolean, numeric, text, jsonb, uuid
) from public, anon, authenticated, service_role;
grant execute on function public.create_diary_entry_from_watchlist(
  uuid, date, text, text, text, boolean, numeric, text, jsonb, uuid
) to authenticated;
