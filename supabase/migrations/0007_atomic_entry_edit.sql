create or replace function public.update_diary_entry(
  p_entry_id uuid,
  p_watched_on date,
  p_watched_where text,
  p_occasion text,
  p_shared_note text,
  p_blind_rating boolean,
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
  -- Resolve the final count after taking the same lock as every other app edit.
  perform 1 from public.entries where id = p_entry_id for update;
  if not found then
    raise no_data_found using message = 'Diary entry not found.';
  end if;

  update public.entries
  set watched_on = p_watched_on,
      watched_where = p_watched_where,
      occasion = p_occasion,
      shared_note = p_shared_note,
      blind_rating = p_blind_rating,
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

revoke all on function public.update_diary_entry(uuid, date, text, text, text, boolean, uuid[], jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.update_diary_entry(uuid, date, text, text, text, boolean, uuid[], jsonb)
  to authenticated;
