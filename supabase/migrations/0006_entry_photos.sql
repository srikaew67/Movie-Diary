-- Private photos attached to diary entries (stored in the diary-media bucket).

create table public.entry_photos (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  storage_path text not null,
  caption text,
  created_at timestamptz not null default now()
);

create index entry_photos_entry_id_idx on public.entry_photos (entry_id);

alter table public.entry_photos enable row level security;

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

grant select, insert, update, delete on table public.entry_photos to authenticated;
grant select on table public.entry_photos to anon;
