create or replace function public.create_diary_entry(
  p_movie_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
  p_blind_rating boolean,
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
    movie_id, watched_on, watched_where, occasion, shared_note, blind_rating, created_by
  )
  values (
    p_movie_id, p_watched_on, p_watched_where, p_occasion, p_shared_note, p_blind_rating, member_id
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

revoke all on function public.create_diary_entry(uuid, date, text, text, text, boolean, numeric, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.create_diary_entry(uuid, date, text, text, text, boolean, numeric, text, jsonb)
  to authenticated;
