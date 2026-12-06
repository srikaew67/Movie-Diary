-- App-level seed data only.
--
-- Supabase's SQL seed cannot safely create auth.users rows (passwords, identity
-- records). The three RLS test auth users are created by the service-role
-- script `scripts/seed-test-users.ts` (`npm run seed:test`), which also inserts
-- their profiles rows.
--
-- The third (unauthorized) test user is intentionally absent from allowed_users.

insert into public.allowed_users (email, role, username)
values
  ('owner@moviediary.test', 'owner', 'owner'),
  ('partner@moviediary.test', 'partner', 'partner')
on conflict (email) do update
set role = excluded.role,
    username = excluded.username;
