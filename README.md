# Our Movie Diary

A private, mobile-first cinema journal for two people (Owner and Partner) to log every film watched together—when, where, occasion, individual 0–10 ratings, personal notes, shared memories, and photos—built with a warm paper / cinema-ticket aesthetic.

> **Privacy First:** Public sign-up is disabled, search crawlers are blocked (`robots.txt` + `noindex, nofollow`), media is stored in a private Supabase Storage bucket behind short-lived signed URLs, and all database tables enforce two-user isolation via PostgreSQL Row Level Security (RLS).

---

## Key Features

- **Two-User Private Access:** Email + password authentication via Supabase Auth with public sign-up disabled and an `allowed_users` allowlist enforced at both route middleware (`src/middleware.ts`) and PostgreSQL RLS (`public.is_allowed_user()`).
- **TMDB Search + Automatic Caching & Manual Fallback:** Server-side movie search (`GET /api/tmdb/search`) keeps `TMDB_API_KEY` off the client and caches chosen films in `movies` by `tmdb_id`. If TMDB is unavailable or rate-limited (`503`), the UI smoothly falls back to manual movie entry with optional private poster upload.
- **Rewatch Support:** Logging an already-cached film creates a new `entries` row linked to the existing `movies` record, preserving every distinct watch date, venue, rating, and memory.
- **Touch-Friendly 0–10 (0.5-Step) Ratings:** Custom `RatingInput` combining a shadcn `Slider`, `+/-` 0.5-step buttons, and direct numeric input, backed by shared bounds (`0`–`10`, `0.5` step).
- **Blind Rating Mode:** When enabled on an entry, the partner's score and note are redacted server-side until the current user submits their own rating—preventing spoilers in the UI, RSC payloads, stats, and exports.
- **Timeline (`/`), Grid/List Views & URL-Driven Filters:** Paginated timeline (20 entries per page, grouped by Month/Year) with Grid/List toggle and shareable `searchParams` filters (`q`, `year`, `genre`, `minScore`, `maxScore`, `higherBy`, `view`, `page`).
- **Watchlist (`/watchlist`) & One-Tap "Mark as Watched":** Shared unwatched queue with `added_by` attribution badges; marking a film watched pre-fills `/entries/new` and links `watched_entry_id` on save.
- **Private Photo Uploads:** Attach 1–5 photos per entry (up to 10 MB each; JPEG, PNG, WebP, GIF, HEIC, or HEIF) stored in the private `diary-media` bucket and rendered using 3600-second signed URLs.
- **Stats (`/stats`), Taste Match % & Yearly Recap (`/recap/[year]`):** Server-aggregated analytics with Recharts visualizations—total films, total runtime, monthly cadence, individual and combined averages, **Taste Match %** (share of mutually rated films within `<= 1.0` point), biggest disagreements, top 10 rated together, favorite genres, most-visited places, plus an **"On This Day"** banner for past-year watch anniversaries.
- **JSON & RFC 4180 CSV Export:** Authenticated download endpoint (`GET /api/export?format=json|csv`) exporting entries, visible ratings, and watchlist items while respecting blind-rating redaction.
- **Dark Mode & Installable PWA:** Warm paper light mode and cozy cinema dark mode via `next-themes` (`Light` / `Dark` / `System`), `src/app/manifest.ts` (`/manifest.webmanifest`), custom SVG/PNG app icons, loading skeletons, and keyboard/screen-reader accessibility polish.

---

## Architecture & Design Decisions

Full architecture details and trade-offs are documented in [docs/superpowers/specs/2026-12-04-movie-diary-design.md](docs/superpowers/specs/2026-12-04-movie-diary-design.md). Key engineering decisions:

1. **Server-First Next.js App Router + `@supabase/ssr` over Client-API or Direct ORM:**
   Server Components load diary data directly with `@supabase/ssr` using the authenticated user's session cookie, and mutations run through Zod-validated Server Actions (`src/app/entries/actions.ts`, `src/app/watchlist/actions.ts`, `src/app/settings/actions.ts`, `src/app/login/actions.ts`). Route Handlers are limited to `GET /api/tmdb/search` and `GET /api/export`. Unlike direct Drizzle/Postgres connections that bypass RLS unless custom JWT wrapping is added per query, `@supabase/ssr` keeps PostgreSQL RLS active on every request while minimizing client JavaScript.

2. **Database-Enforced Two-User RLS (`supabase/migrations/0001_initial_schema.sql`):**
   All seven tables (`allowed_users`, `profiles`, `movies`, `entries`, `ratings`, `entry_photos`, `watchlist`) enable RLS. A `SECURITY DEFINER` helper `public.is_allowed_user()` with `set search_path = public` checks `auth.jwt() ->> 'email'` against `allowed_users` without triggering recursive policy evaluation. Additionally, `profiles` updates are restricted to `id = auth.uid()`, and `ratings` writes (`INSERT`/`UPDATE`/`DELETE`) are restricted to `is_allowed_user() AND user_id = auth.uid()`.

3. **Server-Side Blind Rating Redaction (`redactBlindPartnerRating`):**
   Hiding the partner's score only in CSS or Client Component state would still leak the score inside Next.js React Server Component (RSC) payloads or export responses. Instead, `redactBlindPartnerRating` in `src/lib/entries.ts` strips the partner's `score` and `note` to `null` (with `isHidden: true`) on the server whenever `blind_rating === true` and the viewer has not rated yet. The same redaction helper protects timeline, entry detail, `/stats`, `/recap/[year]`, and `/api/export`.

4. **SQL `DATE` (`YYYY-MM-DD`) vs `TIMESTAMPTZ` for `watched_on`:**
   A movie watched on a calendar evening should never shift to the previous or next day when viewed across timezones. `entries.watched_on` is stored as SQL `DATE`, validated with `isValidIsoDate` (`src/lib/date.ts`), and formatted by parsing integer year/month/day components (`formatWatchedDate`) instead of passing UTC timestamps through `new Date(...)` in the browser timezone.

5. **Single Shared Rating Bounds Across UI, Zod, and PostgreSQL:**
   `RATING_MIN = 0`, `RATING_MAX = 10`, and `RATING_STEP = 0.5` live in `src/lib/config.ts` and feed both `ratingScoreSchema` (`src/lib/validation/entry.ts`) and UI controls (`RatingInput`), matching the database constraint `CHECK (score >= 0 and score <= 10 and mod(score * 10, 5) = 0)` on `public.ratings.score`.

6. **Private Media Storage (`diary-media`) with Short-Lived Signed URLs:**
   Uploaded movie photos and manual posters live in a private Supabase Storage bucket (`public = false`) protected by `is_allowed_user()` storage policies. Paths are validated with `isSafeDiaryStoragePath` (`src/lib/storage-shared.ts`) to reject traversal, schemes, and non-image extensions, and rendered strictly via server-generated 3600-second signed URLs (`SIGNED_URL_EXPIRY_SECONDS = 3600`).

7. **Server-Only TMDB Proxy & Graceful Manual Fallback:**
   `TMDB_API_KEY` is read exclusively on the server (`src/lib/tmdb.ts`, `src/app/api/tmdb/search/route.ts`). When TMDB returns errors, times out, or is unconfigured, the route returns `503` with `{ fallbackToManual: true }` so users can still log any film manually.

---

## Project Structure

```text
src/
  app/
    page.tsx                   # Timeline (/) with On This Day banner, filters & Grid/List view
    login/                     # Email + password sign-in (public sign-up disabled)
    entries/new/               # Log Movie (TMDB search + manual fallback + photos)
    entries/[id]/              # Hero entry detail, side-by-side ratings, edit & delete
    watchlist/                 # Shared watchlist + one-tap Mark as Watched
    stats/                     # Analytics dashboard (Recharts, Taste Match %, Top 10)
    recap/[year]/              # Yearly cinema recap
    settings/                  # Profile customization, Dark/Light/System theme, JSON/CSV export
    api/tmdb/search/route.ts   # Authenticated TMDB search proxy
    api/export/route.ts        # Authenticated JSON / RFC 4180 CSV export
    manifest.ts & robots.ts    # PWA manifest + crawler disallow rules
  components/                  # EntryCard, RatingInput, TimelineFilters, PhotoUploader, NavShell, etc.
  lib/                         # entries, stats, recap, export, tmdb, storage, date, validation, config
  middleware.ts                # Supabase session refresh + auth route guard
supabase/
  config.toml                  # Local Supabase config (enable_signup = false)
  migrations/0001_initial_schema.sql
  seed.sql                     # Seeds local/CI allowed_users (owner & partner)
scripts/
  seed-test-users.ts           # Idempotent Admin API seeder for local/CI test auth users
tests/
  unit/                        # Vitest unit tests (validation, blind rating, date, stats, recap, export, etc.)
  components/                  # React Testing Library component tests
  rls/rls.test.ts              # Static schema/RLS checks + live Supabase RLS security suite
  e2e/                         # Playwright specs (auth, core-diary, filters, watchlist)
```

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development. Never commit real secrets.

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server | Supabase project URL (`Project Settings -> API`) or local `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & Server | Supabase anonymous/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Supabase service-role key (used for admin seeding/scripts; never expose to the browser) |
| `TMDB_API_KEY` | Server-only | TMDB v3 API key (`https://www.themoviedb.org/settings/api`) |
| `ALLOWED_EMAIL_1` | Server / Setup | Email address of the Owner account |
| `ALLOWED_EMAIL_2` | Server / Setup | Email address of the Partner account |
| `SUPABASE_TEST_URL` | Test / CI only | Local Supabase API URL for live RLS tests (`tests/rls/rls.test.ts`) |
| `SUPABASE_TEST_ANON_KEY` | Test / CI only | Local Supabase anon key for live RLS tests |
| `SUPABASE_TEST_SERVICE_ROLE_KEY` | Test / CI only | Local Supabase service-role key for `npm run seed:test` and live RLS cleanup |

---

## Local Setup & Verification

### 1. Install Dependencies

```bash
npm install
cp .env.example .env.local
```

### 2. Start Local Supabase, Apply Migrations & Seed Test Users (Optional for Full Live Stack)

Requires [Supabase CLI](https://supabase.com/docs/guides/cli) and Docker:

```bash
supabase start
supabase db reset   # applies supabase/migrations/0001_initial_schema.sql and supabase/seed.sql
```

Copy the API URL, `anon` key, and `service_role` key printed by `supabase status` into `.env.local` (both `NEXT_PUBLIC_SUPABASE_*` / `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_TEST_*`), add your `TMDB_API_KEY`, then seed the local auth users (`owner@moviediary.test`, `partner@moviediary.test`, and the unauthorized `stranger@moviediary.test` used to verify RLS denial):

```bash
npm run seed:test
```

### 3. Run the App

```bash
npm run dev
```

Visit `http://127.0.0.1:3000`.

### 4. Verification Commands

| Check | Command | Notes |
|---|---|---|
| Lint | `npm run lint` | ESLint (`eslint-config-next`) |
| Typecheck | `npm run typecheck` | Runs `next typegen && tsc --noEmit` (or `npx tsc --noEmit`) |
| Unit, Component & Static RLS Tests + Coverage | `npx vitest run --coverage` | Runs all Vitest suites (`npm run test:coverage`) |
| Live RLS Security Suite | `npm run test:rls` | Runs `tests/rls/rls.test.ts` (live checks require `SUPABASE_TEST_URL`, `SUPABASE_TEST_ANON_KEY`, and `SUPABASE_TEST_SERVICE_ROLE_KEY`) |
| Playwright E2E Suite | `npx playwright test` | Runs 8 scenarios across 4 spec files (`npm run test:e2e`); requires local Supabase + Chromium (`npx playwright install --with-deps chromium`) |
| Production Build | `npm run build` | Verifies Next.js production bundle & route generation |

---

## Production Deployment Guide (Vercel + Supabase Cloud)

1. **Create a Supabase Cloud Project:**
   - Provision a new Supabase project and link or apply `supabase/migrations/0001_initial_schema.sql` (`supabase db push` or SQL Editor).
   - Confirm the private `diary-media` bucket and all `is_allowed_user()` RLS policies were created.

2. **Disable Public Sign-Up & Provision the Two Allowed Accounts:**
   - In Supabase Dashboard -> **Authentication -> Providers -> Email** (or Auth Settings), disable **"Allow new users to sign up"** so strangers cannot self-register.
   - In **Authentication -> Users**, manually invite or create the two accounts (`ALLOWED_EMAIL_1` and `ALLOWED_EMAIL_2`) and ensure their emails are confirmed.
   - Insert both emails into `public.allowed_users` (using the SQL Editor):
     ```sql
     insert into public.allowed_users (email, role)
     values
       ('you@example.com', 'owner'),
       ('partner@example.com', 'partner')
     on conflict (email) do update set role = excluded.role;
     ```
   - Optionally insert matching `public.profiles` rows (users can also customize display names and accent colors in `/settings`).

3. **Deploy to Vercel:**
   - Import the repository into Vercel (Framework Preset: **Next.js**).
   - Configure Production Environment Variables in Vercel:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `TMDB_API_KEY`
     - `ALLOWED_EMAIL_1`
     - `ALLOWED_EMAIL_2`
   - Do **not** set `SUPABASE_TEST_*` variables in production.
   - Trigger a deployment (`vercel --prod` or push to `main`).

4. **Post-Deployment Verification:**
   - Verify `/` redirects unauthenticated visitors to `/login` and `/login` shows no sign-up option.
   - Sign in as both accounts, confirm TMDB search + photo upload + blind rating reveal + export work end-to-end, and confirm `/robots.txt` returns `Disallow: /`.
   - Confirm the required TMDB attribution notice remains visible in the app footer.
   - Run production Lighthouse mobile/desktop audits and capture portfolio screenshots against the deployed URL.

---

## Verified Engineering Metrics & Resume Highlights

All metrics below are directly measured from this repository (commit `ecec7cd`):

- **Unit, Component & Static RLS Suite (`npx vitest run --coverage`):** **25 test files, 177 tests passed** (plus **8 live-Supabase RLS security tests** in `tests/rls/rls.test.ts` that run when `SUPABASE_TEST_URL` / `SUPABASE_TEST_ANON_KEY` are configured, such as in GitHub Actions CI).
- **Measured Code Coverage (`@vitest/coverage-v8`, `All files`):** **86.39% statements | 75.97% branches | 93.5% functions | 86.56% lines**.
- **Playwright E2E Suite (`tests/e2e/`):** **8 scenarios across 4 spec files** (`auth.spec.ts`, `core-diary.spec.ts`, `filters.spec.ts`, `watchlist.spec.ts`), wired into [.github/workflows/ci.yml](.github/workflows/ci.yml) alongside a live local Supabase stack and mocked TMDB responses.
- **Static & Build Checks:** `npm run lint` (ESLint), `npx tsc --noEmit` (TypeScript strict mode), and `npm run build` (`next build`) all pass cleanly.
- **Pending Post-Deployment Verification:** Production Vercel deployment URL, live Lighthouse mobile/desktop audit scores, and production screenshots are pending external Vercel/Supabase Cloud provisioning and have intentionally not been fabricated here.

### Portfolio / Resume Summary Points

- Built a private two-user cinema diary with **Next.js App Router, TypeScript (`strict: true`), Tailwind CSS, shadcn/ui, and Supabase**, enforcing two-account isolation across 7 tables and private media storage using PostgreSQL **Row Level Security (`SECURITY DEFINER` allowlist + per-user rating policies)**.
- Implemented server-side **blind-rating redaction**, timezone-safe SQL `DATE` handling, server-proxied **TMDB search with caching and manual fallback**, **3600s signed URLs** for private photo uploads, Recharts analytics with **Taste Match %**, yearly recaps, and **JSON / RFC 4180 CSV export**.
- Verified with **177 Vitest unit/component/static-RLS tests (86.39% statement / 93.5% function coverage)**, **8 live Supabase RLS security tests**, and **8 Playwright E2E scenarios** integrated into GitHub Actions CI.

---

## TMDB Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
