<p align="center">
  <img src="public/icons/icon.svg" alt="Our Movie Diary icon" width="96">
</p>

<h1 align="center">Our Movie Diary</h1>

<p align="center">
  <b>A private, mobile-first movie &amp; series diary for two.</b><br>
  Log watch dates, blind ratings, shared memories, photos, and yearly recaps.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-A84B2F?labelColor=1F1B18&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-A84B2F?labelColor=1F1B18&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-A84B2F?labelColor=1F1B18&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-A84B2F?labelColor=1F1B18&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/TypeScript-5-A84B2F?labelColor=1F1B18&logo=typescript&logoColor=white" alt="TypeScript 5">
</p>

<p align="center">
  <a href="#key-features">Features</a> ·
  <a href="#project-structure">Structure</a> ·
  <a href="#local-setup">Local Setup</a> ·
  <a href="#verification">Verification</a> ·
  <a href="#deploy-on-vercel-and-supabase-cloud">Deploy</a>
</p>

## Key Features

- **Private access.** Sign in with a username or email and password. Supabase Auth manages sessions, and the `allowed_users` table controls access to the shared diary.
- **Explore and TMDB search.** Browse movies and TV series, see which titles you have watched or added to your Watchlist, and load more search results as needed. Explore, the diary entry form, and the Watchlist form search automatically about 350 ms after you stop typing. Enter and the Search button submit immediately. In Explore, genre and sort controls apply to the loaded results while keeping the search term. You can also enter titles manually.
- **Timeline and rewatches.** Browse the diary in a responsive grid, grouped by month. The timeline shows 20 entries per page and supports shareable title, year, genre, and score filters. Each rewatch can have its own date, venue, notes, ratings, and photos.
- **Ratings and Blind Rating.** Rate entries on a 0–5 star scale in 0.5-star steps. In Blind Rating mode, the app hides the other person's score and note until you submit your own rating. The database allows both allowlisted accounts to read rating rows and limits rating writes to their own rows.
- **Shared Watchlist.** See who added each title. Marking a title as watched opens a prefilled entry form and atomically links the Watchlist item inside the same database transaction when the entry is saved.
- **Private photos.** Each entry can have up to five photos, at up to 10 MiB each. Photos and manually uploaded posters use the private `diary-media` bucket and one-hour signed URLs.
- **Stats and yearly recap.** See watch history, runtime, rankings, top genres, and Taste Match, the percentage of entries both people rated within one point of each other. The Timeline also highlights titles watched on the same date in previous years.
- **Export and appearance.** JSON includes diary entries, visible ratings, and the Watchlist. CSV includes diary entries and visible ratings. The app supports light, dark, and system themes and can be installed from a supported browser.

## Project Structure

| Path                                                                             | Purpose                                                                           |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`src/app/(app)/`](<src/app/(app)>)                                              | Timeline, Explore, diary entries, Watchlist, Stats, Recap, and Settings           |
| [`src/app/(auth)/`](<src/app/(auth)>)                                            | Sign-in, forgot-password, and reset-password pages                                |
| [`src/app/api/`](src/app/api)                                                    | Authenticated TMDB, profile, and export endpoints                                 |
| [`src/proxy.ts`](src/proxy.ts)                                                   | Supabase session refresh and access checks for page routes                        |
| [`src/components/`](src/components) and [`src/lib/`](src/lib)                    | Shared UI, validation, and data access                                            |
| [`supabase/migrations/`](supabase/migrations)                                    | Database schema, Row Level Security, private storage, and atomic diary, Watchlist, Timeline, and Stats RPCs |
| [`scripts/seed-test-users.ts`](scripts/seed-test-users.ts) and [`tests/`](tests) | Local test accounts and unit, component, RLS, and Playwright tests                |

Watch dates are stored as SQL `DATE` values so they keep the same calendar day across timezones. The server caches selected TMDB titles by `(media_type, tmdb_id)`, which keeps a movie and a TV series with the same TMDB ID distinct. Timeline and Stats use database RPCs when available.

## Local Setup

Use Node.js 22, as in [GitHub Actions](.github/workflows/ci.yml), plus the Supabase CLI and Docker for the local database.

1. Install dependencies and create the local environment file.

   ```bash
   npm ci
   cp .env.example .env.local
   ```

2. Start the local Supabase stack and apply the migrations and seed data.

   ```bash
   supabase start
   supabase db reset
   supabase status
   ```

3. In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from the local stack. Set `TMDB_API_KEY` to enable TMDB search. Set the `SUPABASE_TEST_*` variables to the same local stack for live RLS tests. Keep real keys out of Git.
4. Seed the local test accounts and start the app.

   ```bash
   node --env-file=.env.local --experimental-strip-types scripts/seed-test-users.ts
   npm run dev
   ```

5. Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The seeder creates owner, partner, and unauthorized test accounts. Their local credentials are listed in [`.env.example`](.env.example).

### Environment Variables

| Variable                                                                        | Purpose                                                                                    |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`                                                      | Supabase project URL                                                                       |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                                 | Public key used by the browser and server session clients                                  |
| `SUPABASE_SERVICE_ROLE_KEY`                                                     | Server-only key used by admin helpers, including username sign-in and signed-media caching |
| `TMDB_API_KEY`                                                                  | Server-only TMDB v3 key for Explore and title search                                       |
| `NEXT_PUBLIC_SITE_URL`                                                          | Optional app URL used to generate password recovery links                                  |
| `SUPABASE_TEST_URL`, `SUPABASE_TEST_ANON_KEY`, `SUPABASE_TEST_SERVICE_ROLE_KEY` | Local or CI credentials for the live RLS suite                                             |

## Verification

| Check                                 | Command                 |
| ------------------------------------- | ----------------------- |
| Lint                                  | `npm run lint`          |
| Typecheck                             | `npm run typecheck`     |
| Unit, component, and static RLS tests | `npm test`              |
| Coverage                              | `npm run test:coverage` |
| Live RLS tests                        | `npm run test:rls`      |
| Playwright                            | `npm run test:e2e`      |
| Production build                      | `npm run build`         |

Export the local `SUPABASE_TEST_*` variables in your shell before running live RLS tests. Playwright uses the local Next.js dev server and seeded Supabase accounts. Install Chromium with `npx playwright install chromium` before running it.

## Deploy on Vercel and Supabase Cloud

1. Create or link your Supabase Cloud project, then run `supabase db push` to apply the migrations in [`supabase/migrations/`](supabase/migrations), currently `0001` through `0009`.
2. Disable public sign-up in Supabase Auth. Create and confirm the two accounts, add their emails and roles to `public.allowed_users`, and make sure each account has a matching `public.profiles` row with its Auth user ID. Set an optional `username` in `allowed_users` for username sign-in.
3. Connect the repository to Vercel (`vercel.json` pins Serverless Functions to Tokyo `hnd1` to co-locate with Supabase Cloud `ap-northeast-1`). Set the Supabase URL, public key, service-role key, and TMDB key from the environment table for the production project. Use the production app URL for `NEXT_PUBLIC_SITE_URL` if you want a fixed origin for recovery links.
4. Set the Supabase Auth Site URL and allow the app's recovery callback URL for your deployment. The app requests `/auth/callback?next=/reset-password`.
5. Verify both accounts can sign in, then check password recovery, search, photo uploads, Blind Rating, and export on the deployment.

## TMDB Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
