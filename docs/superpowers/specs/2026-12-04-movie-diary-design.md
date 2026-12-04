# Our Movie Diary — Design Document

**Date:** 2026-12-04  
**Status:** Draft (pending review)  
**Workspace:** `/home/tnk/Desktop/Project/Movie-Diary`

---

## 1. Intent & Why

**What it is:** A private, personal movie diary web app for exactly two people (Owner and Partner) to log every movie they watch together—when, where, occasion, individual 0–10 ratings (0.5 step), individual notes, shared memory, and photos—designed with a warm, scrapbook / cinema-ticket aesthetic.

**Why we're building it:**
1. **Personal utility:** A fast, mobile-first, private space the couple actually enjoys using on their phones right after watching a movie.
2. **Portfolio evidence:** Real, verifiable engineering proof of **Next.js (App Router), TypeScript, PostgreSQL (Supabase + RLS), Unit/Component/RLS/E2E testing, CI/CD, and Vercel deployment**—with real measured coverage and Lighthouse metrics in `README.md`.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Fast initial load and responsive UX on both mobile phones and desktop (`Server Components` + `next/image` + minimal client JS).
- Warm, deliberate "cinema diary / ticket stub" UI built with **Tailwind CSS** and **shadcn/ui**.
- Strict 2-user privacy enforced at the database layer (**PostgreSQL Row Level Security**) as well as auth/route middleware.
- Full feature set across Milestones M1–M5:
  - **M1:** Project setup, Supabase schema/migrations, RLS, Email+Password auth (2 allowed users, no public sign-up), CI pipeline.
  - **M2:** Server-side TMDB search + `movies` caching, manual entry fallback, rewatch support, CRUD entries, individual ratings/notes, blind rating toggle, timeline & detail hero page, unit + E2E tests.
  - **M3:** Search & filters, watchlist + one-tap "mark as watched", private photo uploads (1–5 per entry).
  - **M4:** Stats page (Recharts, taste-match, biggest disagreements, top 10, favorite genres/places), yearly recap (`/recap/[year]`), JSON/CSV data export.
  - **M5:** Design polish, dark mode, PWA, "On this day" reminder, Lighthouse accessibility/performance pass, Vercel deployment, `README.md` with screenshots & real metrics.

### Non-Goals
- Public profiles, public movie pages, comments from strangers, social feeds, recommendation algorithms, or video streaming.
- Public sign-up or self-service registration.

### Anti-Goals
- Generic SaaS/admin dashboard look.
- Exposing `TMDB_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` to the browser.
- Relying only on client-side checks instead of database RLS.
- Reporting unrun tests or invented metrics.

---

## 3. Constraints

1. **Auth & Access:** Email + Password via Supabase Auth with public sign-up disabled. Production allows only the 2 pre-configured emails. Local/CI test environments include a seeded 3rd user specifically to verify RLS isolation.
2. **Privacy & SEO:** `noindex, nofollow` meta tags and `robots.txt` disallowing all crawlers. Private Supabase Storage bucket (`diary-media`) accessed only via short-lived signed URLs generated server-side.
3. **TMDB API Rules:** Server-side calls only. Graceful fallback to manual entry if TMDB is down or rate-limited. Required TMDB logo and attribution notice in the footer/about section.
4. **Data Integrity:**
   - Rating step (`0.5`) and range (`0`–`10`) defined as a single shared config constant and enforced in both **Zod** and **PostgreSQL `CHECK`**.
   - `watched_on` stored as SQL `DATE` (not `TIMESTAMPTZ`) to prevent timezone off-by-one-day bugs.
   - No `dangerouslySetInnerHTML` for user-generated text.
5. **Dependencies & Process:** Ask before adding libraries beyond Next.js, TypeScript, Tailwind CSS, shadcn/ui (+ `lucide-react` / `next-themes` / `clsx` / `tailwind-merge`), `@supabase/ssr` / `@supabase/supabase-js`, `zod`, `recharts`, `vitest` + Testing Library, and `playwright`. Build milestone-by-milestone with Conventional Commits.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. Server-First App Router** | Server Components fetch via `@supabase/ssr`; mutations via Server Actions + Zod; Route Handlers only for `/api/tmdb/search` and `/api/export`. | Minimal client JS, fast mobile/desktop load, native RLS via user session cookie, zero extra fetch library. Interactive controls (rating slider, filters) live in focused Client Components. | **Selected** |
| **2. API-Driven Client Components** | Next.js serves thin shells; all reads/writes go through `/api/*` Route Handlers fetched from Client Components. | Familiar REST pattern, but duplicates boilerplate (route + client fetch + types), ships larger JS bundles to phones, and loses zero-waterfall SSR. | Rejected |
| **3. Drizzle ORM + Supabase Auth** | Use Drizzle for type-safe SQL queries alongside Supabase Auth. | Great SQL ergonomics for stats, but Drizzle's direct Postgres connection bypasses Supabase RLS by default unless custom JWT session wrapping is built for every query. | Rejected |

---

## 5. Architecture & Technical Design

### 5.1 Tech Stack
- **Framework:** Next.js (App Router), TypeScript (`strict: true`)
- **UI & Styling:** Tailwind CSS + **shadcn/ui** (Button, Card, Input, Textarea, Dialog, Sheet, Badge, Slider, Select, Tabs, Skeleton, Sonner/Toast) + `lucide-react` + `next-themes`
- **Database, Auth & Storage:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`), versioned SQL migrations in `supabase/migrations/`
- **Validation:** `zod` (shared schemas for Server Actions, API routes, and forms)
- **Charts:** `recharts` (loaded dynamically or inside `/stats` client island to keep timeline bundle small)
- **Testing:** `vitest` + `@testing-library/react` + `@playwright/test`

### 5.2 Database Schema & RLS
Tables (all with `ENABLE ROW LEVEL SECURITY`):
1. `allowed_users`: `email (text primary key)`, `role ('owner' | 'partner')`, `created_at`.
2. `profiles`: `id (uuid PK = auth.users.id)`, `display_name (text)`, `avatar_url (text)`, `accent_color (text)`, `created_at`.
3. `movies`: `id (uuid PK)`, `tmdb_id (integer unique nullable)`, `title (text not null)`, `original_title (text)`, `year (integer)`, `runtime_min (integer)`, `genres (text[])`, `overview (text)`, `poster_path (text)`, `poster_storage_path (text nullable — for manual uploads)`, `created_at`.
4. `entries`: `id (uuid PK)`, `movie_id (uuid FK -> movies)`, `watched_on (date not null)`, `watched_where (text)`, `occasion (text)`, `shared_note (text)`, `blind_rating (boolean not null default false)`, `created_by (uuid FK -> profiles)`, `created_at`, `updated_at`.
5. `ratings`: `id (uuid PK)`, `entry_id (uuid FK -> entries on delete cascade)`, `user_id (uuid FK -> profiles)`, `score (numeric(3,1) CHECK (score >= 0 AND score <= 10 AND mod(score * 10, 5) = 0))`, `note (text)`, `updated_at`, `UNIQUE (entry_id, user_id)`.
6. `entry_photos`: `id (uuid PK)`, `entry_id (uuid FK -> entries on delete cascade)`, `storage_path (text not null)`, `caption (text)`, `created_at`.
7. `watchlist`: `id (uuid PK)`, `movie_id (uuid FK -> movies)`, `added_by (uuid FK -> profiles)`, `note (text)`, `watched_entry_id (uuid nullable FK -> entries on delete set null)`, `created_at`.

**RLS Policy Model:**
- Helper SQL function `is_allowed_user()` checks `EXISTS (SELECT 1 FROM allowed_users WHERE lower(email) = lower(auth.jwt() ->> 'email'))`.
- All 7 tables require `is_allowed_user()` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- `profiles`: `UPDATE` restricted to `id = auth.uid()`.
- `ratings`: `INSERT`, `UPDATE`, `DELETE` restricted to `is_allowed_user() AND user_id = auth.uid()`.
- Storage bucket `diary-media` (private): `SELECT`, `INSERT`, `DELETE` restricted via `storage.objects` policies checking `is_allowed_user()`.

### 5.3 Key Application Behaviors
- **Auth & Middleware:** Next.js `middleware.ts` refreshes Supabase session cookies and redirects unauthenticated requests (except `/login` and `/api/health` if any) to `/login`. Public sign-up is disabled in Supabase; `/login` only renders Email + Password sign-in.
- **Blind Rating Protection:** When `entry.blind_rating === true` and the current user has not yet submitted a row in `ratings` for that `entry_id`, the Server Component data loader **redacts the partner's `score` and `note`** before passing props to Client Components—preventing score leaks via RSC payload inspection.
- **TMDB Search & Caching:**
  - `GET /api/tmdb/search?q=...` runs server-side using `TMDB_API_KEY`, returning normalized movie candidates.
  - Selecting a movie upserts into `movies` by `tmdb_id` (or reuses existing row on rewatch).
  - If TMDB fails or rate-limits, UI shows a friendly notice and opens the manual entry form (title, year, optional poster upload to `diary-media`).
- **Timeline (`/`) & Filters:**
  - URL `searchParams` drive search & filters (`q`, `year`, `genre`, `minScore`, `maxScore`, `higherBy`, `view=grid|list`, `page`).
  - Paginated (e.g., 20 entries per page) grouped by Month/Year, newest `watched_on` first.
  - Shows "On this day" banner when entries match today's month+day from prior years.
- **Touch-Friendly Rating Input:** Custom `RatingInput` component using shadcn `Slider` + `+/-` stepper buttons (`0.5` step) + direct numeric input, displaying large readable `8.5 / 10`.
- **Watchlist (`/watchlist`):** Lists unwatched movies with `added_by` badge; one-tap "Mark as watched" navigates to `/entries/new?movieId=...&watchlistId=...` and links `watched_entry_id` on save.
- **Stats (`/stats`) & Yearly Recap (`/recap/[year]`):**
  - Computed server-side from `entries` + `ratings` + `movies`: total movies, total runtime, movies/month chart, each person's average & combined average, **taste match** (% of movies rated by both where `|scoreA - scoreB| <= 1.0`), biggest disagreements, top 10 together, favorite genres, most-used places.
- **Export (`/api/export?format=json|csv`):** Authenticated Route Handler returning downloadable JSON or CSV of all entries, ratings, and watchlist items.
- **PWA & Dark Mode:** `manifest.webmanifest` + icons in `public/`, `next-themes` toggle in `/settings` (warm paper light mode + cozy cinema dark mode).

### 5.4 Design Direction
- **Palette:** Warm cream/paper background (`#FAF7F2` light / `#141210` dark), deep charcoal ink, subtle ticket-stub borders, and two distinct user accent colors (e.g., warm terracotta for Owner, cool slate-teal for Partner) used consistently on score badges and note cards.
- **Typography:** `next/font/google` serif display font (e.g. `Fraunces`) for movie titles and headers + clean sans-serif (`Plus Jakarta Sans` / `Inter`) for metadata and body.
- **Hero Entry Detail (`/entries/[id]`):** Large poster, metadata strip (`watched_on`, `watched_where`, `occasion`), side-by-side rating badges + average/difference, two-voice note cards, shared memory section, and photo gallery.

---

## 6. Testing & Verification Strategy

1. **Unit & Component Tests (`Vitest` + Testing Library):**
   - Rating validation (0–10, 0.5 step config constant), taste-match calculation, stats aggregation, `DATE` formatting without timezone shift.
   - Components: `RatingInput`, `EntryCard`, `TimelineFilters`.
2. **RLS Security Tests:**
   - Dedicated test suite against Supabase verifying: (a) anonymous client gets 0 rows / denied writes, (b) 3rd authenticated user (not in `allowed_users`) gets 0 rows / denied writes, (c) Owner cannot update/delete Partner's `ratings` row.
3. **E2E Tests (`Playwright`):**
   - TMDB API mocked via Playwright route/test-mode fixture in CI (no live TMDB calls in CI).
   - Scenarios: Login -> Add entry via TMDB -> Verify in timeline -> Edit own rating -> Verify cannot edit partner's rating -> Filter timeline -> Watchlist to entry -> Blind rating reveal.
4. **CI Pipeline (GitHub Actions):**
   - Runs `eslint`, `tsc --noEmit`, `vitest run --coverage`, `next build`, and `playwright test`.

---

## 7. Left to the Builder

- Exact `shadcn/ui` component installation order and styling tweaks within the warm paper/cinema palette.
- Exact `next/font/google` serif/sans pairing and Tailwind CSS token names.
- Pagination page size (default 20) and signed URL expiry duration (default 3600s).
- Whether `/stats` aggregations live in pure TypeScript helpers (easy to unit-test with Vitest) or Postgres views/RPCs.
