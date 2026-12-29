-- Atomic diary write RPCs (SECURITY INVOKER with empty search_path).
-- Keeps entry creation, initial rating, photo attachments, watchlist linking,
-- and entry edits transactional under the caller's RLS permissions.

create or replace function public.create_diary_entry(
  p_movie_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
  p_score numeric,
  p_rating_note text,
  p_photos jsonb
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  member_id uuid := auth.uid();
  new_entry_id uuid;
  new_photo_count int;
begin
  if member_id is null or not public.is_allowed_user() then
    raise insufficient_privilege using message = 'Access restricted to allowlisted users.';
  end if;

  new_photo_count := jsonb_array_length(coalesce(p_photos, '[]'::jsonb));
  if new_photo_count > 5 then
    raise check_violation using message = 'You can attach up to 5 photos per entry.';
  end if;

  if p_score is null and nullif(btrim(p_rating_note), '') is not null then
    raise check_violation using message = 'Please pick a rating score before saving a rating note.';
  end if;

  insert into public.entries (
    movie_id, watched_on, watched_where, occasion, shared_note, created_by
  )
  values (
    p_movie_id, p_watched_on, p_watched_where, p_occasion, p_shared_note, member_id
  )
  returning id into new_entry_id;

  if p_score is not null then
    begin
      -- Reject unsupported precision before the numeric column can round it.
      if p_score < 0 or p_score > 5 or mod(p_score * 2, 1) <> 0 then
        raise check_violation using message = 'Rating must be in 0.5 increments between 0 and 5.';
      end if;

      insert into public.ratings (entry_id, user_id, score, note)
      values (new_entry_id, member_id, p_score, p_rating_note);
    exception when others then
      raise using errcode = sqlstate, message = 'Failed to save your rating: ' || sqlerrm;
    end;
  end if;

  if new_photo_count > 0 then
    begin
      insert into public.entry_photos (entry_id, storage_path, caption)
      select new_entry_id, photo.storage_path, photo.caption
      from jsonb_to_recordset(p_photos) as photo(storage_path text, caption text);
    exception when others then
      raise using errcode = sqlstate, message = 'Failed to attach photos: ' || sqlerrm;
    end;
  end if;

  return new_entry_id;
end;
$$;

revoke all on function public.create_diary_entry(uuid, date, text, text, text, numeric, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.create_diary_entry(uuid, date, text, text, text, numeric, text, jsonb)
  to authenticated;

create or replace function public.create_diary_entry_from_watchlist(
  p_movie_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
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
  uuid, date, text, text, text, numeric, text, jsonb, uuid
) from public, anon, authenticated, service_role;
grant execute on function public.create_diary_entry_from_watchlist(
  uuid, date, text, text, text, numeric, text, jsonb, uuid
) to authenticated;

create or replace function public.update_diary_entry(
  p_entry_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
  p_removed_photo_ids uuid[],
  p_photos jsonb
)
returns text[]
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  removed_paths text[] := '{}'::text[];
  new_photo_count int;
begin
  if auth.uid() is null or not public.is_allowed_user() then
    raise insufficient_privilege using message = 'Access restricted to allowlisted users.';
  end if;

  new_photo_count := jsonb_array_length(coalesce(p_photos, '[]'::jsonb));
  perform 1 from public.entries where id = p_entry_id for update;
  if not found then
    raise no_data_found using message = 'Diary entry not found.';
  end if;

  update public.entries
  set watched_on = p_watched_on,
      watched_where = p_watched_where,
      occasion = p_occasion,
      shared_note = p_shared_note,
      updated_at = clock_timestamp()
  where id = p_entry_id;

  if new_photo_count > 0 or cardinality(p_removed_photo_ids) > 0 then
    with removed as (
      delete from public.entry_photos
      where entry_id = p_entry_id and id = any(p_removed_photo_ids)
      returning storage_path
    )
    select coalesce(array_agg(distinct removed.storage_path), '{}'::text[])
    into removed_paths
    from removed;

    if (select count(*) from public.entry_photos where entry_id = p_entry_id)
      + new_photo_count > 5 then
      raise check_violation using message = 'You can attach up to 5 photos per entry.';
    end if;

    insert into public.entry_photos (entry_id, storage_path, caption)
    select p_entry_id, photo.storage_path, photo.caption
    from jsonb_to_recordset(coalesce(p_photos, '[]'::jsonb)) as photo(storage_path text, caption text);
  end if;

  return array(
    select removed.path
    from unnest(removed_paths) as removed(path)
    where not exists (
      select 1 from public.entry_photos where entry_id = p_entry_id and storage_path = removed.path
    )
  );
end;
$$;

revoke all on function public.update_diary_entry(uuid, date, text, text, text, uuid[], jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.update_diary_entry(uuid, date, text, text, text, uuid[], jsonb)
  to authenticated;
