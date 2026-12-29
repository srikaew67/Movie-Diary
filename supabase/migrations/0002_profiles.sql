-- Member profiles linked to Supabase Auth users.
-- Reads/writes require the allowlist; updates are restricted to the caller's own row.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  accent_color text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_allowed_user());

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (public.is_allowed_user());

create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_allowed_user() and id = auth.uid())
  with check (public.is_allowed_user() and id = auth.uid());

create policy profiles_delete on public.profiles
  for delete to authenticated
  using (public.is_allowed_user());

grant select, insert, update, delete on table public.profiles to authenticated;
grant select on table public.profiles to anon;
