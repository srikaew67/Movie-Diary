-- Remove the unused blind_rating feature from entries and update all RPCs
-- so both allowlisted members always see each other's ratings directly.

drop function if exists public.create_diary_entry_from_watchlist(
  uuid, date, text, text, text, boolean, numeric, text, jsonb, uuid
);

drop function if exists public.create_diary_entry(
  uuid, date, text, text, text, boolean, numeric, text, jsonb
);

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

drop function if exists public.update_diary_entry(
  uuid, date, text, text, text, boolean, uuid[], jsonb
);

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

create or replace function public.get_timeline_page_data(
  p_q text default null,
  p_year int default null,
  p_genre text default null,
  p_min_score numeric default null,
  p_max_score numeric default null,
  p_page int default 1,
  p_page_size int default 20,
  p_month_day text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with
params as (
  select
    auth.uid() as viewer_id,
    nullif(btrim(p_q), '') as norm_q,
    p_year as norm_year,
    nullif(btrim(p_genre), '') as norm_genre,
    p_min_score as min_score,
    p_max_score as max_score,
    greatest(1, coalesce(p_page, 1)) as page,
    least(100, greatest(1, coalesce(p_page_size, 20))) as page_size,
    case
      when p_month_day is not null and btrim(p_month_day) ~ '^\d{4}-\d{2}-\d{2}$'
        then left(btrim(p_month_day), 4)::int
      when p_month_day is not null and btrim(p_month_day) ~ '^\d{2}-\d{2}$'
        then extract(year from current_date)::int
      else null::int
    end as ref_year,
    case
      when p_month_day is not null and btrim(p_month_day) ~ '^(\d{4}-)?\d{2}-\d{2}$'
        then right(btrim(p_month_day), 5)
      else null::text
    end as ref_mm_dd
),
base_entries as (
  select
    e.id,
    e.movie_id,
    e.watched_on,
    to_char(e.watched_on, 'YYYY-MM-DD') as watched_on_str,
    extract(year from e.watched_on)::int as watched_year,
    to_char(e.watched_on, 'MM-DD') as watched_mm_dd,
    e.watched_where,
    e.occasion,
    e.shared_note,
    e.created_by,
    e.created_at,
    e.updated_at,
    jsonb_build_object(
      'id', m.id,
      'tmdb_id', m.tmdb_id,
      'media_type', m.media_type,
      'title', m.title,
      'original_title', m.original_title,
      'year', m.year,
      'runtime_min', m.runtime_min,
      'genres', m.genres,
      'overview', m.overview,
      'poster_path', m.poster_path,
      'poster_storage_path', m.poster_storage_path,
      'imdb_id', m.imdb_id,
      'tmdb_rating', m.tmdb_rating,
      'created_at', m.created_at
    ) as movie_json,
    m.title as movie_title,
    m.original_title as movie_original_title,
    m.genres as movie_genres
  from public.entries e
  join public.movies m on m.id = e.movie_id
),
entry_ratings as (
  select
    be.id as entry_id,
    r.id as rating_id,
    r.user_id,
    r.updated_at,
    coalesce(r.user_id = prm.viewer_id, false) as is_mine,
    r.score as visible_score,
    r.note as visible_note,
    case
      when p.id is not null then jsonb_build_object(
        'id', p.id,
        'display_name', p.display_name,
        'avatar_url', p.avatar_url,
        'accent_color', p.accent_color
      )
      else null::jsonb
    end as profile_json
  from base_entries be
  cross join params prm
  join public.ratings r on r.entry_id = be.id
  left join public.profiles p on p.id = r.user_id
),
entry_rating_aggs as (
  select
    er.entry_id,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', er.rating_id,
          'entry_id', er.entry_id,
          'user_id', er.user_id,
          'score', case when er.visible_score is null then null else er.visible_score::float8 end,
          'note', er.visible_note,
          'updated_at', er.updated_at,
          'profile', er.profile_json
        )
        order by er.updated_at asc, er.rating_id asc
      ),
      '[]'::jsonb
    ) as ratings_json,
    (
      array_agg(
        jsonb_build_object(
          'id', er.rating_id,
          'entry_id', er.entry_id,
          'user_id', er.user_id,
          'score', case when er.visible_score is null then null else er.visible_score::float8 end,
          'note', er.visible_note,
          'updated_at', er.updated_at,
          'profile', er.profile_json
        )
        order by er.updated_at asc, er.rating_id asc
      ) filter (where er.is_mine)
    )[1] as my_rating_json,
    (
      array_agg(
        jsonb_build_object(
          'id', er.rating_id,
          'entry_id', er.entry_id,
          'user_id', er.user_id,
          'score', case when er.visible_score is null then null else er.visible_score::float8 end,
          'note', er.visible_note,
          'updated_at', er.updated_at,
          'profile', er.profile_json
        )
        order by er.updated_at asc, er.rating_id asc
      ) filter (where not er.is_mine)
    )[1] as partner_rating_json,
    (
      array_agg(er.visible_score order by er.updated_at asc, er.rating_id asc)
      filter (where er.is_mine)
    )[1] as my_score,
    (
      array_agg(er.visible_score order by er.updated_at asc, er.rating_id asc)
      filter (where not er.is_mine)
    )[1] as partner_score,
    case
      when count(er.visible_score) > 0
        then round(avg(er.visible_score)::numeric, 2)
      else null::numeric
    end as average_score
  from entry_ratings er
  group by er.entry_id
),
projected_entries as (
  select
    be.*,
    era.average_score,
    jsonb_build_object(
      'id', be.id,
      'movie_id', be.movie_id,
      'watched_on', be.watched_on_str,
      'watched_where', be.watched_where,
      'occasion', be.occasion,
      'shared_note', be.shared_note,
      'created_by', be.created_by,
      'created_at', be.created_at,
      'updated_at', be.updated_at,
      'movie', be.movie_json,
      'myRating', era.my_rating_json,
      'partnerRating', era.partner_rating_json,
      'ratings', coalesce(era.ratings_json, '[]'::jsonb),
      'averageScore', case when era.average_score is null then null else era.average_score::float8 end,
      'scoreDifference', case
        when era.my_score is not null and era.partner_score is not null
          then round(abs(era.my_score - era.partner_score)::numeric, 1)::float8
        else null::float8
      end,
      'photos', '[]'::jsonb,
      'posterSignedUrl', null::text
    ) as entry_json
  from base_entries be
  left join entry_rating_aggs era on era.entry_id = be.id
),
available_years_agg as (
  select coalesce(jsonb_agg(y.yr order by y.yr desc), '[]'::jsonb) as years
  from (
    select distinct be.watched_year as yr
    from base_entries be
  ) y
),
raw_genres as (
  select
    be.id as entry_id,
    btrim(g.val) as trimmed_genre,
    lower(btrim(g.val)) as lower_genre,
    be.watched_on,
    be.created_at,
    g.ord
  from base_entries be
  cross join lateral unnest(coalesce(be.movie_genres, '{}'::text[])) with ordinality as g(val, ord)
  where g.val is not null and btrim(g.val) <> ''
),
dedup_genres as (
  select distinct on (rg.lower_genre)
    rg.trimmed_genre,
    rg.lower_genre
  from raw_genres rg
  order by rg.lower_genre, rg.watched_on desc, rg.created_at desc, rg.entry_id desc, rg.ord asc
),
available_genres_agg as (
  select coalesce(
    jsonb_agg(dg.trimmed_genre order by dg.lower_genre asc, dg.trimmed_genre asc),
    '[]'::jsonb
  ) as genres
  from dedup_genres dg
),
filtered_entries as (
  select
    pe.entry_json,
    pe.watched_on,
    pe.created_at,
    pe.id as entry_id
  from projected_entries pe
  cross join params prm
  where
    (
      prm.norm_q is null
      or strpos(lower(pe.movie_title), lower(prm.norm_q)) > 0
      or strpos(lower(coalesce(pe.movie_original_title, '')), lower(prm.norm_q)) > 0
    )
    and (prm.norm_year is null or pe.watched_year = prm.norm_year)
    and (
      prm.norm_genre is null
      or exists (
        select 1
        from unnest(coalesce(pe.movie_genres, '{}'::text[])) as g(val)
        where g.val is not null and lower(btrim(g.val)) = lower(prm.norm_genre)
      )
    )
    and (
      prm.min_score is null
      or (pe.average_score is not null and pe.average_score >= prm.min_score)
    )
    and (
      prm.max_score is null
      or (pe.average_score is not null and pe.average_score <= prm.max_score)
    )
),
total_stats as (
  select count(*)::int as total_count
  from filtered_entries
),
paged_entries as (
  select
    fe.entry_json,
    fe.watched_on,
    fe.created_at,
    fe.entry_id
  from filtered_entries fe
  order by fe.watched_on desc, fe.created_at desc, fe.entry_id desc
  limit (select page_size from params)
  offset ((select page from params)::bigint - 1) * (select page_size from params)::bigint
),
paged_entries_agg as (
  select coalesce(
    jsonb_agg(
      pe.entry_json
      order by pe.watched_on desc, pe.created_at desc, pe.entry_id desc
    ),
    '[]'::jsonb
  ) as entries
  from paged_entries pe
),
on_this_day_agg as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entry', pe.entry_json,
        'yearsAgo', (prm.ref_year - pe.watched_year)
      )
      order by pe.watched_on desc, pe.created_at desc, pe.id desc
    ),
    '[]'::jsonb
  ) as items
  from projected_entries pe
  cross join params prm
  where prm.ref_year is not null
    and prm.ref_mm_dd is not null
    and pe.watched_mm_dd = prm.ref_mm_dd
    and pe.watched_year < prm.ref_year
)
select jsonb_build_object(
  'entries', (select entries from paged_entries_agg),
  'totalCount', (select total_count from total_stats),
  'page', (select page from params),
  'pageSize', (select page_size from params),
  'totalPages', (
    select case
      when ts.total_count = 0 then 0
      else ceil(ts.total_count::numeric / prm.page_size)::int
    end
    from total_stats ts
    cross join params prm
  ),
  'currentUserId', coalesce((select viewer_id::text from params), ''),
  'availableYears', (select years from available_years_agg),
  'availableGenres', (select genres from available_genres_agg),
  'onThisDayEntries', (select items from on_this_day_agg)
);
$$;

revoke all on function public.get_timeline_page_data(text, int, text, numeric, numeric, int, int, text) from public;
grant execute on function public.get_timeline_page_data(text, int, text, numeric, numeric, int, int, text) to authenticated;

create or replace function public.get_diary_stats_summary(
  p_year int default null,
  p_partner_id uuid default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with
params as (
  select
    auth.uid() as owner_id,
    p_year as filter_year,
    coalesce(
      p_partner_id,
      (
        select p.id
        from public.profiles p
        where auth.uid() is not null and p.id <> auth.uid()
        order by p.created_at asc
        limit 1
      ),
      (
        select r.user_id
        from public.ratings r
        join public.entries e on e.id = r.entry_id
        where auth.uid() is not null and r.user_id <> auth.uid()
        order by e.watched_on desc, e.created_at desc
        limit 1
      ),
      (
        select e.created_by
        from public.entries e
        where auth.uid() is not null and e.created_by <> auth.uid()
        order by e.watched_on desc, e.created_at desc
        limit 1
      )
    ) as partner_id
),
all_years as (
  select coalesce(
    jsonb_agg(y.yr order by y.yr desc),
    '[]'::jsonb
  ) as years
  from (
    select distinct extract(year from e.watched_on)::int as yr
    from public.entries e
  ) y
),
scoped_entries as (
  select
    e.id,
    e.watched_on,
    to_char(e.watched_on, 'YYYY-MM-DD') as watched_on_str,
    to_char(e.watched_on, 'YYYY-MM') as month_key,
    (array['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'])[extract(month from e.watched_on)::int]
      || ' ' || to_char(e.watched_on, 'YYYY') as month_label,
    nullif(btrim(e.watched_where), '') as watched_where_trimmed,
    e.created_at,
    m.title,
    m.year as movie_year,
    case
      when m.runtime_min is not null and m.runtime_min > 0 then m.runtime_min
      else 0
    end as safe_runtime_min,
    m.genres as movie_genres
  from public.entries e
  join public.movies m on m.id = e.movie_id
  cross join params prm
  where prm.filter_year is null or extract(year from e.watched_on)::int = prm.filter_year
),
visible_ratings as (
  select
    se.id as entry_id,
    r.user_id,
    r.score::numeric as score,
    r.updated_at,
    r.id as rating_id
  from scoped_entries se
  join public.ratings r on r.entry_id = se.id
),
entry_rating_aggs as (
  select
    vr.entry_id,
    (
      array_agg(vr.score order by vr.updated_at asc, vr.rating_id asc)
      filter (where prm.owner_id is not null and vr.user_id = prm.owner_id)
    )[1] as owner_score,
    (
      array_agg(vr.score order by vr.updated_at asc, vr.rating_id asc)
      filter (where prm.partner_id is not null and vr.user_id = prm.partner_id)
    )[1] as partner_score,
    case
      when count(vr.score) > 0
        then round(avg(vr.score)::numeric, 2)
      else null::numeric
    end as entry_avg
  from visible_ratings vr
  cross join params prm
  group by vr.entry_id
),
entry_scores as (
  select
    se.id as entry_id,
    se.title,
    se.movie_year,
    se.watched_on,
    se.watched_on_str,
    se.month_key,
    se.month_label,
    se.watched_where_trimmed,
    se.created_at,
    se.safe_runtime_min,
    se.movie_genres,
    era.owner_score,
    era.partner_score,
    era.entry_avg
  from scoped_entries se
  left join entry_rating_aggs era on era.entry_id = se.id
),
summary_scalars as (
  select
    count(*)::int as total_movies,
    coalesce(sum(es.safe_runtime_min), 0)::int as total_runtime_min,
    round(avg(es.owner_score)::numeric, 2)::float8 as owner_avg,
    round(avg(es.partner_score)::numeric, 2)::float8 as partner_avg,
    round(avg(es.entry_avg)::numeric, 2)::float8 as combined_avg,
    case
      when count(*) filter (where es.owner_score is not null and es.partner_score is not null) > 0
        then round(
          (
            (count(*) filter (
              where es.owner_score is not null
                and es.partner_score is not null
                and round(abs(es.owner_score - es.partner_score)::numeric, 2) <= 1.0
            ))::numeric
            / (count(*) filter (where es.owner_score is not null and es.partner_score is not null))::numeric
          ) * 100
        )::int
      else null::int
    end as taste_match_pct
  from entry_scores es
),
movies_per_month as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'month', m.month_key,
        'label', m.month_label,
        'count', m.cnt
      )
      order by m.month_key asc
    ),
    '[]'::jsonb
  ) as items
  from (
    select
      es.month_key,
      min(es.month_label) as month_label,
      count(*)::int as cnt
    from entry_scores es
    group by es.month_key
  ) m
),
biggest_disagreements as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entryId', d.entry_id,
        'title', d.title,
        'year', d.movie_year,
        'watchedOn', d.watched_on_str,
        'ownerScore', d.owner_score::float8,
        'partnerScore', d.partner_score::float8,
        'absDiff', d.abs_diff::float8
      )
      order by d.abs_diff desc, d.watched_on desc, d.created_at desc, d.entry_id desc
    ),
    '[]'::jsonb
  ) as items
  from (
    select
      es.entry_id,
      es.title,
      es.movie_year,
      es.watched_on,
      es.watched_on_str,
      es.created_at,
      es.owner_score,
      es.partner_score,
      round(abs(es.owner_score - es.partner_score)::numeric, 2) as abs_diff
    from entry_scores es
    where es.owner_score is not null
      and es.partner_score is not null
      and round(abs(es.owner_score - es.partner_score)::numeric, 2) > 0
    order by abs_diff desc, es.watched_on desc, es.created_at desc, es.entry_id desc
    limit 5
  ) d
),
top_10_together as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entryId', t.entry_id,
        'title', t.title,
        'year', t.movie_year,
        'watchedOn', t.watched_on_str,
        'averageScore', t.entry_avg::float8,
        'ownerScore', case when t.owner_score is null then null else t.owner_score::float8 end,
        'partnerScore', case when t.partner_score is null then null else t.partner_score::float8 end
      )
      order by t.entry_avg desc, t.watched_on desc, t.created_at desc, t.entry_id desc
    ),
    '[]'::jsonb
  ) as items
  from (
    select
      es.entry_id,
      es.title,
      es.movie_year,
      es.watched_on,
      es.watched_on_str,
      es.created_at,
      es.entry_avg,
      es.owner_score,
      es.partner_score
    from entry_scores es
    where es.entry_avg is not null
    order by es.entry_avg desc, es.watched_on desc, es.created_at desc, es.entry_id desc
    limit 10
  ) t
),
entry_genres_dedup as (
  select distinct on (es.entry_id, lower(btrim(g.val)))
    es.entry_id,
    es.watched_on,
    es.created_at,
    es.entry_avg,
    btrim(g.val) as trimmed_genre,
    lower(btrim(g.val)) as lower_genre,
    g.ord
  from entry_scores es
  cross join lateral unnest(coalesce(es.movie_genres, '{}'::text[])) with ordinality as g(val, ord)
  where g.val is not null and btrim(g.val) <> ''
  order by es.entry_id, lower(btrim(g.val)), g.ord asc
),
genre_stats as (
  select
    (array_agg(egd.trimmed_genre order by egd.watched_on desc, egd.created_at desc, egd.entry_id desc, egd.ord asc))[1] as genre,
    egd.lower_genre,
    count(*)::int as cnt,
    round(avg(egd.entry_avg)::numeric, 2)::float8 as avg_score
  from entry_genres_dedup egd
  group by egd.lower_genre
),
favorite_genres as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'genre', gs.genre,
        'count', gs.cnt,
        'avgScore', gs.avg_score
      )
      order by gs.cnt desc, coalesce(gs.avg_score, -1) desc, lower(gs.genre) asc, gs.genre asc
    ),
    '[]'::jsonb
  ) as items
  from genre_stats gs
),
place_stats as (
  select
    (array_agg(es.watched_where_trimmed order by es.watched_on desc, es.created_at desc, es.entry_id desc))[1] as place,
    lower(es.watched_where_trimmed) as lower_place,
    count(*)::int as cnt
  from entry_scores es
  where es.watched_where_trimmed is not null
  group by lower(es.watched_where_trimmed)
),
top_places as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'place', ps.place,
        'count', ps.cnt
      )
      order by ps.cnt desc, lower(ps.place) asc, ps.place asc
    ),
    '[]'::jsonb
  ) as items
  from place_stats ps
)
select jsonb_build_object(
  'availableYears', (select years from all_years),
  'partnerId', (select partner_id::text from params),
  'stats', jsonb_build_object(
    'totalMovies', ss.total_movies,
    'totalRuntimeMin', ss.total_runtime_min,
    'moviesPerMonth', (select items from movies_per_month),
    'ownerAvg', ss.owner_avg,
    'partnerAvg', ss.partner_avg,
    'combinedAvg', ss.combined_avg,
    'tasteMatchPct', ss.taste_match_pct,
    'biggestDisagreements', (select items from biggest_disagreements),
    'top10Together', (select items from top_10_together),
    'favoriteGenres', (select items from favorite_genres),
    'topPlaces', (select items from top_places)
  )
)
from summary_scalars ss;
$$;

revoke all on function public.get_diary_stats_summary(int, uuid) from public;
grant execute on function public.get_diary_stats_summary(int, uuid) to authenticated;

alter table public.entries drop column if exists blind_rating;
