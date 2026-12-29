-- Individual ratings (0..5 in 0.5-star increments) and notes per entry and member.
-- Readable by both allowlisted members; writes are restricted to the caller's own rows.

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  score numeric(3, 1) not null,
  note text,
  updated_at timestamptz not null default now(),
  constraint ratings_score_check
    check (score >= 0 and score <= 5 and mod(score * 10, 5) = 0),
  unique (entry_id, user_id)
);

create index ratings_entry_id_idx on public.ratings (entry_id);
create index ratings_user_id_idx on public.ratings (user_id);

alter table public.ratings enable row level security;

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

grant select, insert, update, delete on table public.ratings to authenticated;
grant select on table public.ratings to anon;
