-- Add optional case-insensitive unique username to allowed_users so users
-- can sign in with either username or email. Username-to-email resolution
-- runs strictly server-side; anonymous RLS remains locked to zero rows.

alter table public.allowed_users
  add column if not exists username text;

alter table public.allowed_users
  drop constraint if exists allowed_users_username_format_check;

alter table public.allowed_users
  add constraint allowed_users_username_format_check
  check (username is null or username ~ '^[a-zA-Z0-9._-]{2,40}$');

create unique index if not exists allowed_users_username_lower_idx
  on public.allowed_users (lower(username))
  where username is not null;
