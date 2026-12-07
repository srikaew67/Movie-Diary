# Romantic Memory-Book Copy Harmonization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harmonize user-facing copy across all Movie Diary pages into a cohesive, warm memory-book tone (`"Save a memory"`, `"Memory details"`, `"Partner"`) and centralize remaining hardcoded UI strings into `src/lib/i18n.ts`.

**Architecture:** All UI strings are typed and defined in the `Dictionary` interface and `en` object in `src/lib/i18n.ts`, read via `getDictionary()` in Server Components and `useI18n()` in Client Components. After adding the centralized keys and updating existing wording in `src/lib/i18n.ts` and `src/lib/stats.ts`, page and form components are wired to read from `dict` while updating affected test expectations.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Vitest + React Testing Library, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-07-romantic-memory-copy-design.md`

## Global Constraints

- Only change copy and extract strings into `src/lib/i18n.ts`; make zero layout, routing, schema, or API changes.
- Preserve accessible labels relied on by unit/component/E2E tests: `"Search movies"`, `"Search TMDB movies"`, `"Movie title"`, `"Release year"`, `"Genres"`, `"Watched on"`, `"Where"`, `"Occasion"`, `"Shared memory"`, `"Save entry"`, `"Save changes"`, `"Mark as watched"`, `"No movies logged yet"`, `"No matching movies found"`, `"Show all movies"`, `"Account name / Username or Email"`, `"Log a Movie"` test trigger text children where directly passed, and `Total Movies` / `Hours Watched`.
- Replace clinical `"log"` (for new memories/rewatches), `"screening"`, and `"Co-viewer"` wording with warm memory-book copy (`"Save a memory"`, `"Save a rewatch"`, `"Memory details"`, `"watch"` / `"watches"`, `"Partner"`).

## Review Focus

- `tests/unit/i18n.test.ts` must verify new dictionary keys compile and render valid non-empty strings without `"Co-viewer"` or `"screening"` phrasing regressions.
- `add-to-watchlist-form.tsx` must continue rendering `aria-label="Search TMDB movies"` and label prefixes `Movie title`, `Release year`, `Genres` so existing watchlist component and E2E tests pass unchanged.
- `ExploreMoviesView` (`explore.logMovie`) updates `"Log movie"` -> `"Save memory"` while preserving `+ Watchlist`, `In Watchlist`, and `/entries/new?tmdbId=...&type=tv` href attributes tested in `tests/components/explore-movies-view.test.tsx`.
- `StatsCharts` empty-state wording update keeps `"Movies per Month"` and `"Favorite Genres"` titles intact and matches updated `tests/unit/stats-charts.test.tsx`.
- `YearlyRecapPage` (`src/app/recap/[year]/page.tsx`) empty year state must interpolate `{year}` via `dict.recap.emptyTitle(year)` and `dict.recap.emptyDesc(year)` cleanly.

---

### Task 1: Harmonize Dictionary Copy & Partner Fallback

**Files:**
- Modify: `src/lib/i18n.ts`
- Modify: `src/lib/stats.ts:487`
- Test: `tests/unit/i18n.test.ts`

**Interfaces:**
- Produces in `Dictionary` (`src/lib/i18n.ts`):
  - `home.onThisDaySubtitle: string`
  - `entryDetail.logRewatch: string`
  - `entryDetail.addSharedMemory: string`
  - `entryDetail.managePhotos: string`
  - `watchlist.addFormTitle: string`, `watchlist.addFormDesc: string`, `watchlist.enterManually: string`, `watchlist.searchTmdb: string`, `watchlist.manualTitleLabel: string`, `watchlist.manualYearLabel: string`, `watchlist.manualGenresLabel: string`, `watchlist.noTmdbResults: string`, `watchlist.tmdbUnavailableNotice: string`, `watchlist.tmdbReachError: string`, `watchlist.selectOrManualError: string`, `watchlist.enterTitleError: string`, `watchlist.searchErrorFallback: string`
  - `stats.monthsChartEmpty: string`, `stats.genresChartEmpty: string`, `stats.topTogetherEmpty: string`, `stats.disagreementsEmpty: string`
  - `recap.emptyTitle: (year: number) => string`, `recap.emptyDesc: (year: number) => string`, `recap.backToAllTimeStats: string`, `recap.topTogetherEmpty: (year: number) => string`, `recap.disagreementsEmpty: (year: number) => string`
- Updates `src/lib/stats.ts`: `partnerName` fallback `"Co-viewer"` -> `"Partner"`.

- [ ] **Step 1: Read `tests/unit/i18n.test.ts` to inspect existing test structure**

Run: read `tests/unit/i18n.test.ts` lines 1–60.

- [ ] **Step 2: Add failing test assertions in `tests/unit/i18n.test.ts` for romantic memory-book dictionary copy**

Add assertions checking that `getDictionary("en")` provides:
- `dict.home.logMovie === "Save a memory"`
- `dict.home.emptyCta === "Save your first memory"`
- `dict.home.onThisDaySubtitle === "Memories from this date in years past"`
- `dict.entryDetail.coViewerFallback === "Partner"`
- `dict.entryDetail.logRewatch === "Save a rewatch"`
- `dict.explore.logMovie === "Save memory"`
- `dict.stats.monthsChartEmpty.length > 0` and `dict.recap.emptyTitle(2026).includes("2026")`
- Neither `JSON.stringify(dict)` contains `"Co-viewer"` nor `dict.home.logMovie` / `dict.entryForm.step2Title` / `dict.recap.firstScreening` contains `"screening"` or `"Screening"`.

- [ ] **Step 3: Run `tests/unit/i18n.test.ts` to verify it fails**

Run: `npx vitest run tests/unit/i18n.test.ts`
Expected: FAIL on missing new dictionary properties and old values (`"Log a movie"`, `"Co-viewer"`).

- [ ] **Step 4: Update `Dictionary` & `en` in `src/lib/i18n.ts` and fallback in `src/lib/stats.ts`**

Exact copy replacements in `src/lib/i18n.ts`:
- `home`:
  - `logMovie`: `"Save a memory"`
  - `onThisDaySubtitle`: `"Memories from this date in years past"`
  - `noEntriesFilteredDesc`: `"No memories match your active search or filters."`
  - `noEntriesEmptyDesc`: `"Start your private cinema journal by saving your next movie night together — where you watched it, the occasion, and both of your ratings."`
  - `emptyCta`: `"Save your first memory"`
- `entryDetail`:
  - `logRewatch`: `"Save a rewatch"`
  - `addSharedMemory`: `"Add one"`
  - `managePhotos`: `"Manage photos"`
  - `noSharedNote`: `"No shared memory added for this watch yet."`
  - `noPhotosAdded`: `"No photos added for this memory yet."`
  - `coViewerFallback`: `"Partner"`
- `ratingForm`:
  - `revisePrompt`: `"Want to revisit your score or personal thoughts?"`
- `entryForm`:
  - `logTitle`: `"Save a memory"`
  - `logSubtitle`: `"Capture when and where you watched it together, along with your thoughts."`
  - `editSubtitle`: `"Update memory details, notes, and photos."`
  - `step1Title`: `"1. What did you watch?"`
  - `step2Title`: `"2. Memory details"`
  - `sharedNotePlaceholder`: `"Write a shared memory from this night together..."`
  - `step3Desc`: `"Add up to 5 private photos from this watch."`
- `watchlist`:
  - `subtitle`: `"Movies & series for your upcoming nights together — turn any pick into a memory in one tap."`
  - Plus centralized form keys (`addFormTitle: "Add to watchlist"`, `addFormDesc: "Search TMDB or add a title manually for your next movie night."`, `enterManually: "Enter manually"`, `searchTmdb: "Search TMDB"`, `manualTitleLabel: "Movie title"`, `manualYearLabel: "Release year"`, `manualGenresLabel: "Genres (comma-separated)"`, `noTmdbResults: "No matching movies found on TMDB. Try another search or enter the details manually."`, `tmdbUnavailableNotice: "TMDB search is unavailable right now — enter the movie details manually below."`, `tmdbReachError: "Could not reach TMDB search — enter the movie details manually below."`, `searchErrorFallback: "Could not search TMDB right now."`, `selectOrManualError: "Please select a movie from search results or switch to manual entry."`, `enterTitleError: "Please enter a movie title."`)
- `settings`:
  - `accountDesc`: `"Signed in to your private diary for two."`
- `stats`:
  - `rateSameToCalc`: `"Rate the same title together to calculate"`
  - `monthlyRhythm`: `"Your movie nights over time"`
  - `topTogetherDesc`: `"Highest-rated picks by combined visible score"`
  - `biggestDisagreementsDesc`: `"Movies & series where your ratings drifted furthest apart"`
  - `favoritePlaces`: `"Favorite Watch Spots"`
  - `favoritePlacesDesc`: `"Where you watched together most often"`
  - `emptyDesc`: `"Save your first memory together to unlock stats and charts."`
  - Plus centralized keys (`monthsChartEmpty: "Save memories with watch dates to see your monthly cadence."`, `genresChartEmpty: "Genre breakdowns appear once saved memories include genres."`, `topTogetherEmpty: "Score a few watched titles to build your shared top 10."`, `disagreementsEmpty: "No disagreements yet — titles rated differently by both of you will show up here."`)
- `recap`:
  - `subtitle`: `(year) => `Your shared movie memories, top picks, and highlights from ${year}.``
  - `firstScreening`: `"First Watch"`
  - `lastScreening`: `"Latest Watch"`
  - `screenings`: `(count) => `${count} ${count === 1 ? "watch" : "watches"}``
  - Plus centralized keys (`emptyTitle: (year) => `No memories saved for ${year} yet``, `emptyDesc: (year) => `Once you save a movie or series watched in ${year}, your highlights, monthly cadence, and shared rankings will appear here.``, `backToAllTimeStats: "Back to all-time stats"`, `topTogetherEmpty: (year) => `Score watched titles from ${year} to build your top 10.``, `disagreementsEmpty: (year) => `No disagreements recorded for ${year} yet.``)
- `explore`:
  - `logMovie`: `"Save memory"`
- In `src/lib/stats.ts:487`, replace `"Co-viewer"` fallback with `"Partner"`.

- [ ] **Step 5: Run `tests/unit/i18n.test.ts` and `tests/unit/stats.test.ts` to verify Task 1 passes**

Run: `npx vitest run tests/unit/i18n.test.ts tests/unit/stats.test.ts`
Expected: PASS

---

### Task 2: Wire Page & Component Copy to Dictionary + Update Affected Component Tests

**Files:**
- Modify: `src/components/on-this-day-banner.tsx:106`
- Modify: `src/components/log-movie-dialog.tsx:28`
- Modify: `src/app/entries/[id]/page.tsx:181,537,556`
- Modify: `src/app/watchlist/add-to-watchlist-form.tsx:117-177,216-248,408-441`
- Modify: `src/app/stats/page.tsx:232,305`
- Modify: `src/components/stats-charts.tsx:101,159`
- Modify: `src/app/recap/[year]/page.tsx:153-168,397,467`
- Test: `tests/components/explore-movies-view.test.tsx:46,62,193`
- Test: `tests/unit/stats-charts.test.tsx:13`

**Interfaces:**
- Consumes new keys on `Dictionary` from Task 1 (`dict.home.onThisDaySubtitle`, `dict.entryDetail.logRewatch`, `dict.entryDetail.addSharedMemory`, `dict.entryDetail.managePhotos`, `dict.watchlist.*`, `dict.stats.*`, `dict.recap.*`).

- [ ] **Step 1: Update `tests/components/explore-movies-view.test.tsx` and `tests/unit/stats-charts.test.tsx` assertions to match new copy**

- In `tests/components/explore-movies-view.test.tsx`: update `/log movie/i` role link queries (lines 62, 193) and test description (line 46) to `/save memory/i` (`Save memory`).
- In `tests/unit/stats-charts.test.tsx`: update line 13 query from `/log films with watch dates/i` to `/save memories with watch dates/i`.

- [ ] **Step 2: Run those two test files to confirm `stats-charts.test.tsx` fails before wiring the component**

Run: `npx vitest run tests/unit/stats-charts.test.tsx tests/components/explore-movies-view.test.tsx`
Expected: `explore-movies-view.test.tsx` PASS (already uses `dict.explore.logMovie`), `stats-charts.test.tsx` FAIL until `stats-charts.tsx` reads `dict.stats.monthsChartEmpty`.

- [ ] **Step 3: Wire hardcoded UI strings to `dict` in page and component files**

- `src/components/on-this-day-banner.tsx`: use `{dict.home.onThisDaySubtitle}`.
- `src/components/log-movie-dialog.tsx`: update `sr-only` loading label to `Loading save memory form...`.
- `src/app/entries/[id]/page.tsx`: use `{dict.entryDetail.logRewatch}`, `{dict.entryDetail.addSharedMemory}`, `{dict.entryDetail.managePhotos}`.
- `src/app/watchlist/add-to-watchlist-form.tsx`: replace hardcoded title, description, toggle button labels, manual field labels, empty search notice, and error messages with `dict.watchlist.*` (keeping `aria-label="Search TMDB movies"` intact).
- `src/app/stats/page.tsx`: use `{dict.stats.topTogetherEmpty}` and `{dict.stats.disagreementsEmpty}`.
- `src/components/stats-charts.tsx`: use `{dict.stats.monthsChartEmpty}` and `{dict.stats.genresChartEmpty}`.
- `src/app/recap/[year]/page.tsx`: use `{dict.recap.emptyTitle(year)}`, `{dict.recap.emptyDesc(year)}`, `{dict.recap.backToAllTimeStats}`, `{dict.recap.topTogetherEmpty(year)}`, and `{dict.recap.disagreementsEmpty(year)}`.

- [ ] **Step 4: Run component and unit tests across all touched areas**

Run: `npx vitest run tests/unit/stats-charts.test.tsx tests/components/explore-movies-view.test.tsx tests/components/watchlist-card.test.tsx tests/components/log-movie-dialog.test.tsx tests/components/timeline-list.test.tsx`
Expected: All 5 test files PASS.

---

### Task 3: Full Verification & Clean Commit

**Files:**
- Verify all modified files + docs (`docs/superpowers/specs/2026-12-07-romantic-memory-copy-design.md`, `docs/superpowers/plans/2026-12-07-romantic-memory-copy.md`)

- [ ] **Step 1: Run `npm run typecheck && npm run lint && npm test` (sandboxed)**

Expected: Exit 0, zero TypeScript/ESLint errors, all Vitest suites pass.

- [ ] **Step 2: Run `npm run build` (`BypassSandbox: true` for Google Fonts access)**

Expected: Production Next.js build succeeds cleanly with exit code 0.

- [ ] **Step 3: Inspect `git status` and commit cleanly on `dev` (`BypassSandbox: true`)**

Stage modified source/test/doc files and create clean commit(s) on `dev`.
