# Our Movie Diary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a private, mobile-first Movie Diary web app for two users (Owner and Partner) across Milestones M1–M5, backed by Next.js App Router, Supabase (PostgreSQL + RLS + Auth + Private Storage), TMDB API, and full unit/RLS/E2E test coverage.

**Architecture:** Server-First App Router using Server Components for fast initial loads, Server Actions with Zod validation for mutations, and Route Handlers only for `/api/tmdb/search` and `/api/export`. `@supabase/ssr` enforces PostgreSQL RLS on every request using the user's session cookie, while `shadcn/ui` + Tailwind CSS deliver a warm scrapbook/cinema-ticket UI.

**Tech Stack:** Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui, `lucide-react`, `next-themes`, `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `recharts`, `vitest` + `@testing-library/react`, `@playwright/test`.

**Spec:** [2026-12-04-movie-diary-design.md](file:///home/tnk/Desktop/Project/Movie-Diary/docs/superpowers/specs/2026-12-04-movie-diary-design.md)

## Global Constraints

- Build in Milestones M1–M5 sequentially; each milestone must run and pass tests before starting the next.
- Commit in small steps using Conventional Commits (`feat(entries): add rating slider`).
- Rating range is `0` to `10` with step `0.5` defined as a single shared config constant (`RATING_STEP = 0.5`), enforced in both Zod and PostgreSQL `CHECK`.
- `watched_on` must be stored as SQL `DATE` (YYYY-MM-DD), never `TIMESTAMPTZ`.
- Public sign-up is disabled; only 2 emails in `allowed_users` are permitted in production (local/CI seed adds a 3rd unauthorized user solely for RLS testing).
- `TMDB_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` must never be exposed to the browser; `.env.example` only, no secrets in repo.
- Add `noindex, nofollow` meta tags and `robots.txt` disallowing all crawlers.
- Include TMDB logo and required attribution notice in the footer.
- Never use `dangerouslySetInnerHTML` for user-generated text.
- Never claim tests pass without running them or invent metrics in `README.md`.

## Review Focus

- **Timezone off-by-one-day on `watched_on`:** Formatting or parsing `YYYY-MM-DD` via `new Date("2026-12-04")` in UTC-negative/positive zones must not shift the displayed calendar day -> pinned in Task 3 (`tests/unit/date.test.ts`).
- **Blind rating leak in RSC/API payload:** When `blind_rating = true` and the current user has not rated yet, the partner's `score` and `note` must be redacted server-side before reaching Client Components -> pinned in Task 6 (`tests/unit/blind-rating.test.ts` + E2E).
- **Invalid rating step bypassing UI:** Submitting `7.3`, `-0.5`, or `10.5` must be rejected by both Zod and PostgreSQL `CHECK` -> pinned in Task 3 (`tests/unit/validation.test.ts`) and Task 2 (`tests/rls/rls.test.ts`).
- **TMDB API failure / rate limit (429/500):** Search returning an upstream error must show a friendly message and allow seamless fallback to manual entry -> pinned in Task 5 (`tests/unit/tmdb.test.ts`) and Task 7 E2E.
- **Unauthorized 3rd user or anonymous access:** Any authenticated user not in `allowed_users`, or an anonymous client, must receive 0 rows and be denied writes on all tables and storage -> pinned in Task 2 (`tests/rls/rls.test.ts`).

---

## File Structure

- `package.json`, `tsconfig.json`, `next.config.ts`, `.env.example`, `.github/workflows/ci.yml` — project config & CI
- `src/app/robots.ts`, `src/app/layout.tsx`, `src/app/manifest.ts` — metadata (`noindex`), fonts, theme provider, PWA
- `supabase/migrations/0001_initial_schema.sql`, `supabase/seed.sql` — schema, RLS policies, private bucket policies, test seed
- `src/lib/config.ts`, `src/lib/date.ts`, `src/lib/validation/entry.ts` — rating constants, date helpers, Zod schemas
- `src/lib/supabase/{client,server,middleware}.ts` — `@supabase/ssr` helpers
- `src/lib/{tmdb,movies,entries,watchlist,storage,stats,recap,export}.ts` — domain & data modules
- `src/app/login/{page,actions}.ts`, `src/middleware.ts` — auth & route protection
- `src/app/page.tsx`, `src/app/entries/{new,[id],[id]/edit}/{page,actions}.ts` — timeline & entry CRUD
- `src/app/watchlist/{page,actions}.ts`, `src/app/stats/page.tsx`, `src/app/recap/[year]/page.tsx`, `src/app/settings/{page,actions}.ts` — discovery, insights, settings
- `src/app/api/{tmdb/search,export}/route.ts` — server-side TMDB proxy & JSON/CSV export
- `src/components/{nav-shell,rating-input,entry-card,timeline-list,timeline-filters,watchlist-card,photo-uploader,stats-charts,on-this-day-banner}.tsx` — UI components
- `tests/{unit,rls,e2e}/*` — Vitest, RLS, and Playwright suites

---

## Milestone 1: Foundation

### Task 1: Project Scaffolding, Tooling & CI

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `.env.example`, `.prettierrc`, `vitest.config.ts`, `playwright.config.ts`, `src/app/robots.ts`, `src/app/layout.tsx`, `.github/workflows/ci.yml`

**Interfaces:**
- Produces: runnable Next.js App Router app with `shadcn/ui`, `vitest`, `playwright`, `eslint`, `tsc --noEmit`, and CI workflow.

- [ ] **Step 1: Initialize Next.js + TypeScript + Tailwind + shadcn/ui**

Scaffold Next.js App Router (`--ts --tailwind --eslint --app --src-dir`) and initialize `shadcn/ui` with base components (`button`, `card`, `input`, `textarea`, `label`, `badge`, `dialog`, `sheet`, `slider`, `select`, `tabs`, `skeleton`, `sonner`), plus `lucide-react`, `next-themes`, `zod`, `@supabase/ssr`, `@supabase/supabase-js`.

- [ ] **Step 2: Configure Vitest, Testing Library, Playwright, Prettier & `.env.example`**

Add `vitest.config.ts` (jsdom + `@vitejs/plugin-react`), `playwright.config.ts`, `.prettierrc`, and `.env.example` containing `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TMDB_API_KEY`, `ALLOWED_EMAIL_1`, `ALLOWED_EMAIL_2`.

- [ ] **Step 3: Add `robots.ts`, `noindex` metadata, and `next.config.ts` TMDB `images.remotePatterns`**

`src/app/robots.ts` returns `{ rules: { userAgent: '*', disallow: '/' } }`. `src/app/layout.tsx` sets `robots: { index: false, follow: false }` and loads serif display + sans-serif body Google Fonts.

- [ ] **Step 4: Add `.github/workflows/ci.yml` and verify baseline scripts**

Run: `npm run lint && npx tsc --noEmit && npx vitest run`
Expected: PASS (0 errors).

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "chore(setup): scaffold Next.js app with shadcn/ui, Vitest, Playwright, and CI"
```

---

### Task 2: Supabase Schema, Migrations, RLS Policies & Seed

**Files:**
- Create: `supabase/migrations/0001_initial_schema.sql`, `supabase/seed.sql`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/types/database.ts`
- Test: `tests/rls/rls.test.ts`

**Interfaces:**
- Consumes: `@supabase/ssr`, `@supabase/supabase-js`.
- Produces: `createClient()` (browser & server), `updateSession(request)` (middleware), SQL tables (`allowed_users`, `profiles`, `movies`, `entries`, `ratings`, `entry_photos`, `watchlist`), private bucket `diary-media`, `is_allowed_user()` RLS helper.

- [ ] **Step 1: Write the failing RLS & DB constraint test**

```ts
// tests/rls/rls.test.ts
describe('RLS & DB constraints', () => {
  it('denies anonymous and 3rd authenticated user from reading or writing any table', async () => {
    // anonClient.from('entries').select('*') -> 0 rows
    // thirdUserClient.from('entries').select('*') -> 0 rows
    // thirdUserClient.from('entries').insert(...) -> error
  });
  it('prevents Owner from updating Partner rating and rejects invalid score step 7.3', async () => {
    // ownerClient.from('ratings').update({ score: 1 }).eq('user_id', partnerId) -> 0 rows updated
    // ownerClient.from('ratings').insert({ ..., score: 7.3 }) -> error
  });
});
```

- [ ] **Step 2: Run RLS test to verify it fails**

Run: `npx vitest run tests/rls/rls.test.ts`
Expected: FAIL (schema/clients not created yet).

- [ ] **Step 3: Write `supabase/migrations/0001_initial_schema.sql`, `supabase/seed.sql`, and `@supabase/ssr` helpers**

Define all 7 tables per Spec Section 5.2, `CHECK (score >= 0 AND score <= 10 AND mod(score * 10, 5) = 0)` on `ratings.score`, `watched_on DATE NOT NULL` on `entries`, `is_allowed_user()` function, RLS policies on all tables + `storage.objects` for private bucket `diary-media`. Seed 2 allowed users + 1 unauthorized 3rd test user in `supabase/seed.sql`. Implement `src/lib/supabase/{client,server,middleware}.ts`.

- [ ] **Step 4: Apply migration & run RLS test**

Run: `npx vitest run tests/rls/rls.test.ts`
Expected: PASS (all RLS isolation, ownership, and score CHECK assertions pass).

- [ ] **Step 5: Commit**

```bash
git add supabase/ src/lib/supabase/ src/types/ tests/rls/
git commit -m "feat(db): add initial schema, RLS policies, private storage bucket, and RLS tests"
```

---

### Task 3: Shared Config, Zod Schemas & Date/Rating Helpers

**Files:**
- Create: `src/lib/config.ts`, `src/lib/validation/entry.ts`, `src/lib/date.ts`
- Test: `tests/unit/validation.test.ts`, `tests/unit/date.test.ts`

**Interfaces:**
- Produces: `RATING_MIN = 0`, `RATING_MAX = 10`, `RATING_STEP = 0.5`, `ratingScoreSchema`, `entryFormSchema`, `manualMovieSchema`, `formatWatchedDate(isoDate: string): string`, `getTodayDateString(): string`.

- [ ] **Step 1: Write failing unit tests for rating validation and date formatting**

```ts
// tests/unit/validation.test.ts
it('accepts 0, 0.5, 8.5, 10 and rejects -0.5, 10.5, 7.3', () => {
  expect(ratingScoreSchema.safeParse(8.5).success).toBe(true);
  expect(ratingScoreSchema.safeParse(7.3).success).toBe(false);
  expect(ratingScoreSchema.safeParse(-0.5).success).toBe(false);
  expect(ratingScoreSchema.safeParse(10.5).success).toBe(false);
});

// tests/unit/date.test.ts
it('formats YYYY-MM-DD without shifting day across timezones', () => {
  expect(formatWatchedDate('2026-12-04')).toBe('Dec 4, 2026');
});
```

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `npx vitest run tests/unit/validation.test.ts tests/unit/date.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/lib/config.ts`, `src/lib/validation/entry.ts`, and `src/lib/date.ts`**

Parse `YYYY-MM-DD` by splitting `[year, month, day]` integers (never `new Date(isoString)` UTC-midnight parsing) so local timezone never shifts the calendar date.

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/unit/validation.test.ts tests/unit/date.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/config.ts src/lib/validation/ src/lib/date.ts tests/unit/
git commit -m "feat(core): add rating config, Zod validation schemas, and timezone-safe date helpers"
```

---

### Task 4: Auth Flow, Route Protection & App Shell

**Files:**
- Create: `src/middleware.ts`, `src/app/login/page.tsx`, `src/app/login/actions.ts`, `src/components/nav-shell.tsx`
- Test: `tests/e2e/auth.spec.ts`

**Interfaces:**
- Consumes: `updateSession` from `src/lib/supabase/middleware.ts`, `createClient` from `src/lib/supabase/server.ts`.
- Produces: Protected route middleware redirecting unauthenticated users to `/login`, `signInAction`, `signOutAction`, mobile-first `NavShell` with TMDB attribution footer.

- [ ] **Step 1: Write failing Playwright auth test**

```ts
// tests/e2e/auth.spec.ts
test('redirects unauthenticated user to /login and signs in allowed user', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  // Fill email + password, submit -> redirects to /
});
```

- [ ] **Step 2: Run Playwright test to verify it fails**

Run: `npx playwright test tests/e2e/auth.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/middleware.ts`, `/login` page & actions, and `NavShell`**

`src/middleware.ts` enforces session refresh and redirects unauthenticated users to `/login`. `/login` renders a warm, minimal Email + Password card (no sign-up link). `NavShell` provides mobile bottom/top navigation and footer with TMDB attribution notice.

- [ ] **Step 4: Run Playwright auth test and typecheck**

Run: `npx tsc --noEmit && npx playwright test tests/e2e/auth.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/middleware.ts src/app/login/ src/components/nav-shell.tsx tests/e2e/auth.spec.ts
git commit -m "feat(auth): add email/password login, route protection middleware, and app shell"
```

---

## Milestone 2: Core Diary

### Task 5: Server-Side TMDB Search & Movie Caching

**Files:**
- Create: `src/lib/tmdb.ts`, `src/lib/movies.ts`, `src/app/api/tmdb/search/route.ts`
- Test: `tests/unit/tmdb.test.ts`

**Interfaces:**
- Produces: `searchTmdbMovies(query: string): Promise<TmdbMovieResult[]>`, `upsertCachedMovie(movie: TmdbMovieResult | ManualMovieInput): Promise<string>` (returns `movie_id`), `GET /api/tmdb/search?q=...`.

- [ ] **Step 1: Write failing unit tests for TMDB normalization and error fallback**

```ts
// tests/unit/tmdb.test.ts
it('normalizes TMDB search results and throws TmdbUnavailableError on 429/500', async () => {
  // mock fetch 200 -> returns normalized { tmdbId, title, year, genres, runtimeMin, overview, posterPath }
  // mock fetch 429 -> throws TmdbUnavailableError
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/tmdb.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/tmdb.ts`, `src/lib/movies.ts`, and `/api/tmdb/search`**

Route Handler checks authenticated session, reads `process.env.TMDB_API_KEY` server-side only, returns `503` with `{ fallbackToManual: true }` on TMDB failure/rate-limit. `upsertCachedMovie` reuses existing `movies` row when `tmdb_id` already exists (enabling rewatch).

- [ ] **Step 4: Run unit test to verify it passes**

Run: `npx vitest run tests/unit/tmdb.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tmdb.ts src/lib/movies.ts src/app/api/tmdb/ tests/unit/tmdb.test.ts
git commit -m "feat(tmdb): add server-side TMDB search route and movie caching"
```

---

### Task 6: Entry CRUD, Blind Rating Projection & Rating Input

**Files:**
- Create: `src/lib/entries.ts`, `src/app/entries/actions.ts`, `src/components/rating-input.tsx`, `src/app/entries/new/page.tsx`, `src/app/entries/[id]/page.tsx`, `src/app/entries/[id]/edit/page.tsx`
- Test: `tests/unit/blind-rating.test.ts`, `tests/components/rating-input.test.tsx`

**Interfaces:**
- Consumes: `RATING_MIN`, `RATING_MAX`, `RATING_STEP`, `entryFormSchema`, `upsertCachedMovie`.
- Produces: `redactBlindPartnerRating(entry, currentUserId)`, `createEntryAction`, `updateEntryAction`, `deleteEntryAction`, `upsertMyRatingAction`, `<RatingInput value onChange />`.

- [ ] **Step 1: Write failing tests for blind rating redaction and `RatingInput` component**

```ts
// tests/unit/blind-rating.test.ts
it('hides partner score and note when blind_rating is true and current user has not rated', () => {
  const result = redactBlindPartnerRating(mockEntryWithPartnerRating, ownerId);
  expect(result.partnerRating?.isHidden).toBe(true);
  expect(result.partnerRating?.score).toBeNull();
});

// tests/components/rating-input.test.tsx
it('increments and decrements by 0.5 step and displays X.X / 10', () => {
  // click + button -> calls onChange(value + 0.5)
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/blind-rating.test.ts tests/components/rating-input.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/entries.ts`, `RatingInput`, Server Actions, and `/entries/{new,[id],[id]/edit}`**

`/entries/[id]` renders the hero layout: big poster, metadata (`watched_on`, `watched_where`, `occasion`), side-by-side rating badges + average/difference, two-voice notes, shared memory, delete with confirmation `Dialog`, and inline "Rate now" for the user who hasn't rated yet.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/blind-rating.test.ts tests/components/rating-input.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/entries.ts src/app/entries/ src/components/rating-input.tsx tests/
git commit -m "feat(entries): add entry CRUD, blind rating protection, detail page, and touch rating input"
```

---

### Task 7: Timeline View & Core E2E Flow

**Files:**
- Create: `src/app/page.tsx`, `src/components/entry-card.tsx`, `src/components/timeline-list.tsx`
- Test: `tests/components/entry-card.test.tsx`, `tests/e2e/core-diary.spec.ts`

**Interfaces:**
- Consumes: `getTimelineEntries(params)` from `src/lib/entries.ts`, `formatWatchedDate` from `src/lib/date.ts`.
- Produces: Paginated timeline grouped by Month/Year, poster grid/list toggle, `EntryCard` component.

- [ ] **Step 1: Write failing component test for `EntryCard` and Playwright E2E for core diary**

```ts
// tests/e2e/core-diary.spec.ts
test('add entry via mocked TMDB -> appears in timeline -> edit own rating -> cannot edit partner rating', async ({ page }) => {
  // mock /api/tmdb/search -> create entry -> verify on / -> open detail -> edit own rating -> verify partner rating has no edit control
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/components/entry-card.test.tsx && npx playwright test tests/e2e/core-diary.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `EntryCard`, `TimelineList`, and `src/app/page.tsx`**

Group entries by Month/Year (`December 2026`), support `view=grid|list` and `page` pagination (20 per page), and render friendly empty state when 0 entries exist.

- [ ] **Step 4: Run component & E2E tests to verify Milestone 2 passes**

Run: `npx vitest run && npx playwright test tests/e2e/core-diary.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/components/entry-card.tsx src/components/timeline-list.tsx tests/
git commit -m "feat(timeline): add month-grouped timeline, grid/list toggle, and core E2E suite"
```

---

## Milestone 3: Discovery

### Task 8: Search & Timeline Filters

**Files:**
- Create: `src/components/timeline-filters.tsx`
- Modify: `src/lib/entries.ts`, `src/app/page.tsx`
- Test: `tests/components/timeline-filters.test.tsx`, `tests/e2e/filters.spec.ts`

**Interfaces:**
- Consumes: URL `searchParams` (`q`, `year`, `genre`, `minScore`, `maxScore`, `higherBy`).
- Produces: Filtered timeline query and mobile-friendly filter `Sheet` / bar.

- [ ] **Step 1: Write failing component and E2E filter tests**

Assert `TimelineFilters` updates URL query params and `tests/e2e/filters.spec.ts` filters timeline by title, genre, and "who rated higher".

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/components/timeline-filters.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `TimelineFilters` and extend `getTimelineEntries()` in `src/lib/entries.ts`**

- [ ] **Step 4: Run component and E2E tests**

Run: `npx vitest run tests/components/timeline-filters.test.tsx && npx playwright test tests/e2e/filters.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/timeline-filters.tsx src/lib/entries.ts src/app/page.tsx tests/
git commit -m "feat(filters): add timeline search and multi-criteria filtering"
```

---

### Task 9: Watchlist & One-Tap Mark as Watched

**Files:**
- Create: `src/lib/watchlist.ts`, `src/app/watchlist/page.tsx`, `src/app/watchlist/actions.ts`, `src/components/watchlist-card.tsx`
- Modify: `src/app/entries/new/page.tsx`, `src/app/entries/actions.ts`
- Test: `tests/e2e/watchlist.spec.ts`

**Interfaces:**
- Consumes: `upsertCachedMovie`, `createEntryAction`.
- Produces: `addToWatchlistAction`, `removeFromWatchlistAction`, `/watchlist` page, one-tap link `/entries/new?movieId=...&watchlistId=...` setting `watchlist.watched_entry_id`.

- [ ] **Step 1: Write failing E2E test for watchlist -> mark as watched**

Add movie to watchlist -> verify `added_by` badge -> click "Mark as watched" -> submit entry -> verify movie is removed from active watchlist and appears in timeline.

- [ ] **Step 2: Run E2E test to verify it fails**

Run: `npx playwright test tests/e2e/watchlist.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement watchlist module, page, actions, and `/entries/new` pre-fill**

- [ ] **Step 4: Run E2E test to verify it passes**

Run: `npx playwright test tests/e2e/watchlist.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/watchlist.ts src/app/watchlist/ src/components/watchlist-card.tsx src/app/entries/ tests/e2e/watchlist.spec.ts
git commit -m "feat(watchlist): add watchlist and one-tap mark-as-watched flow"
```

---

### Task 10: Private Photo Uploads (Entry Photos & Manual Poster)

**Files:**
- Create: `src/lib/storage.ts`, `src/components/photo-uploader.tsx`
- Modify: `src/app/entries/[id]/page.tsx`, `src/app/entries/[id]/edit/page.tsx`, `src/app/entries/new/page.tsx`, `src/app/entries/actions.ts`
- Test: `tests/unit/storage.test.ts`

**Interfaces:**
- Produces: `validatePhotoBatch(files)` (max 5 photos per entry, image MIME + size guard), `getSignedMediaUrls(paths: string[])`, `PhotoUploader` component.

- [ ] **Step 1: Write failing unit tests for photo batch validation (max 5, MIME types, size)**

- [ ] **Step 2: Run unit test to verify it fails**

Run: `npx vitest run tests/unit/storage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/storage.ts`, `PhotoUploader`, and integrate into entry pages**

Upload directly to private `diary-media` bucket; generate short-lived signed URLs (`3600s`) server-side when rendering `/entries/[id]`.

- [ ] **Step 4: Run unit tests and typecheck**

Run: `npx vitest run tests/unit/storage.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/components/photo-uploader.tsx src/app/entries/ tests/unit/storage.test.ts
git commit -m "feat(photos): add private photo uploads and signed URL rendering"
```

---

## Milestone 4: Insights

### Task 11: Stats Calculations & Stats Page

**Files:**
- Create: `src/lib/stats.ts`, `src/app/stats/page.tsx`, `src/components/stats-charts.tsx`
- Test: `tests/unit/stats.test.ts`

**Interfaces:**
- Produces: `computeStats(entries, ownerId, partnerId)` returning `totalMovies`, `totalRuntimeMin`, `moviesPerMonth`, `ownerAvg`, `partnerAvg`, `combinedAvg`, `tasteMatchPct` (`|a - b| <= 1.0`), `biggestDisagreements`, `top10Together`, `favoriteGenres`, `topPlaces`.

- [ ] **Step 1: Write failing unit tests for `computeStats` (taste-match, disagreements, averages, empty state)**

- [ ] **Step 2: Run unit test to verify it fails**

Run: `npx vitest run tests/unit/stats.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/stats.ts`, `StatsCharts` (Recharts), and `src/app/stats/page.tsx`**

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/unit/stats.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/stats.ts src/app/stats/ src/components/stats-charts.tsx tests/unit/stats.test.ts
git commit -m "feat(stats): add taste-match, stats aggregation, and Recharts visualizations"
```

---

### Task 12: Yearly Recap & "On This Day" Reminder

**Files:**
- Create: `src/lib/recap.ts`, `src/app/recap/[year]/page.tsx`, `src/components/on-this-day-banner.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/unit/recap.test.ts`

**Interfaces:**
- Consumes: `computeStats`, `getEntriesForYear(year)`, `getOnThisDayEntries(monthDay)`.
- Produces: `/recap/[year]` ("Our 2026 in movies") and `OnThisDayBanner` on `/`.

- [ ] **Step 1: Write failing unit tests for `getOnThisDayEntries` and yearly recap aggregation**

- [ ] **Step 2: Run unit test to verify it fails**

Run: `npx vitest run tests/unit/recap.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/recap.ts`, `/recap/[year]`, and `OnThisDayBanner`**

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/unit/recap.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/recap.ts src/app/recap/ src/components/on-this-day-banner.tsx src/app/page.tsx tests/unit/recap.test.ts
git commit -m "feat(recap): add yearly recap page and On This Day reminder banner"
```

---

### Task 13: Settings & JSON/CSV Data Export

**Files:**
- Create: `src/lib/export.ts`, `src/app/api/export/route.ts`, `src/app/settings/page.tsx`, `src/app/settings/actions.ts`
- Test: `tests/unit/export.test.ts`

**Interfaces:**
- Produces: `entriesToCsv(rows)` (RFC 4180 escaping), `GET /api/export?format=json|csv`, `updateProfileAction` on `/settings`.

- [ ] **Step 1: Write failing unit test for CSV escaping (commas, quotes, newlines) and JSON export shape**

- [ ] **Step 2: Run unit test to verify it fails**

Run: `npx vitest run tests/unit/export.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/export.ts`, `/api/export`, and `/settings`**

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/unit/export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/export.ts src/app/api/export/ src/app/settings/ tests/unit/export.test.ts
git commit -m "feat(settings): add profile settings and JSON/CSV data export"
```

---

## Milestone 5: Polish & Ship

### Task 14: Dark Mode, PWA, Loading/Empty States & Accessibility Pass

**Files:**
- Create: `src/app/manifest.ts`, `public/icons/*`, `src/app/loading.tsx`, `src/app/entries/[id]/loading.tsx`
- Modify: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/settings/page.tsx`

- [ ] **Step 1: Add `manifest.ts`, PWA icons, `next-themes` dark mode toggle, and `loading.tsx` skeletons**
- [ ] **Step 2: Run full test suite & production build**

Run: `npm run lint && npx tsc --noEmit && npx vitest run --coverage && npm run build && npx playwright test`
Expected: PASS across all suites and clean production build.

- [ ] **Step 3: Commit**

```bash
git add src/ public/
git commit -m "feat(polish): add dark mode, PWA manifest, loading skeletons, and a11y polish"
```

---

### Task 15: README, Production Deployment & Final Verification

**Files:**
- Create/Modify: `README.md`

- [ ] **Step 1: Deploy to Vercel + configure production Supabase & env vars**
- [ ] **Step 2: Run Lighthouse mobile/desktop audit and capture screenshots**
- [ ] **Step 3: Write `README.md`**

Include: overview, screenshots, local setup, env variables, deployment steps, **Design Decisions** section, and **Resume bullets** with real measured test coverage %, E2E scenario count, and Lighthouse scores.

- [ ] **Step 4: Commit**

```bash
git add README.md docs/
git commit -m "docs(readme): add setup guide, design decisions, screenshots, and measured metrics"
```
