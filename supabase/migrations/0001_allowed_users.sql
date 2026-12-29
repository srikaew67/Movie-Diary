-- Allowlist table and SECURITY DEFINER membership helper.
-- Every application table gates access through public.is_allowed_user().

create table public.allowed_users (
  email text primary key,
  role text not null check (role in ('owner', 'partner')),
  username text,
  created_at timestamptz not null default now(),
  constraint allowed_users_username_format_check
    check (username is null or username ~ '^[a-zA-Z0-9._-]{2,40}$')
);

create unique index allowed_users_username_lower_idx
  on public.allowed_users (lower(username))
  where username is not null;

alter table public.allowed_users enable row level security;

-- SECURITY DEFINER: runs as the migration owner (postgres), so reading
-- allowed_users inside this function bypasses allowed_users RLS and avoids
-- infinite recursion. The pinned search_path prevents object shadowing.
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_users
    where auth.jwt() ->> 'email' is not null
      and lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

revoke all on function public.is_allowed_user() from public;
grant execute on function public.is_allowed_user() to anon, authenticated;

create policy allowed_users_select on public.allowed_users
  for select to authenticated
  using (public.is_allowed_user());

create policy allowed_users_insert on public.allowed_users
  for insert to authenticated
  with check (public.is_allowed_user());

create policy allowed_users_update on public.allowed_users
  for update to authenticated
  using (public.is_allowed_user())
  with check (public.is_allowed_user());

create policy allowed_users_delete on public.allowed_users
  for delete to authenticated
  using (public.is_allowed_user());

grant select, insert, update, delete on table public.allowed_users to authenticated;
grant select on table public.allowed_users to anon;
