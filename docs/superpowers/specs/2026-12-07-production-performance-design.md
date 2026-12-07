# Production Performance Optimization — Design Document

**Date:** 2026-12-07  
**Status:** Approved  
**Workspace:** `/home/tnk/Desktop/Project/Movie-Diary`

---

## 1. Intent & Why

**What this addresses:** Page transitions ("เปลี่ยนหน้า") and image loading ("โหลดรูป") remain noticeably slow in production.

**Current production topology & bottlenecks:**
- Users are in Thailand (`+07:00`), Next.js (`16.5.0`) runs on Vercel in **Singapore (`sin1`)** (recently moved from `iad1`), and Supabase (Auth, PostgREST, Storage) runs in **Tokyo (`ap-northeast-1`)**.
- Because every Vercel ↔ Supabase round-trip crosses `sin1` ↔ `ap-northeast-1` (~65–75 ms RTT each), sequential and duplicate server calls compound into multi-hundred-millisecond delays on every route change:
  1. `src/middleware.ts` calls `supabase.auth.getUser()` and then `isUserAllowlisted()` sequentially on every route/RSC request, and then page Server Components and data helpers (`getTimelineEntries`, `getOnThisDayEntries`, `getDiaryStatsData`, `getEntryById`, `getEntriesForYear`, and route `page.tsx` files) call `supabase.auth.getUser()` again.
  2. Home (`/`, `src/app/page.tsx`) fetches the entire `entries` table twice (`getTimelineEntries` and `getOnThisDayEntries`), includes `entry_photos` joins even when timeline doesn't display entry photos, and calls `admin.auth.admin.listUsers({ page: 1, perPage: 200 })` on every visit. Similarly, `/recap/[year]` (`getYearlyRecap`) fetches entries via `getDiaryStatsData` and again via `getEntriesForYear`.
  3. `NavShell` (`src/components/nav-shell.tsx`) never receives `initialUser`, so `ProfileMenuToggle` fires an extra client `fetch("/api/me")` on mount; `LogMovieProvider` (`src/components/log-movie-dialog.tsx`) statically imports `NewEntryForm` (and its photo uploader, image cropper, and rating controls) into every authenticated route's bundle.
  4. Five authenticated routes (`/explore`, `/watchlist`, `/stats`, `/settings`, `/recap/[year]`, plus `/entries/new`) have no `loading.tsx`, so clicking between pages stalls on the previous page until the full RSC payload arrives instead of showing an immediate skeleton via Next.js partial prefetching/streaming.
  5. TMDB posters (`image.tmdb.org`, already sized `w342` / `w500`) render through `<Image>` without `unoptimized`, routing every poster through Vercel's `/_next/image` optimizer proxy instead of TMDB's edge CDN.
  6. `getTmdbMovieDetails` (`src/lib/tmdb.ts`) has no `revalidate` cache window, forcing live TMDB API calls on `/entries/[id]` (especially in Thai `locale === "th"`).
  7. Private `diary-media` assets (avatars, manual posters, entry photos) call `createSignedUrls(..., 3600)` on every page render, producing a fresh `?token=...` query string each time so browsers cannot HTTP-cache previously downloaded images across navigations.

**Success criteria:**
- Navigating between `/`, `/explore`, `/watchlist`, `/stats`, `/settings`, `/recap/[year]`, and `/entries/[id]` feels responsive (instant skeleton transition + minimal Vercel ↔ Supabase round-trips).
- TMDB posters load directly from TMDB CDN without `/_next/image` server proxying, and private `diary-media` images reuse cached browser assets across navigations.
- Zero regression to two-user security, RLS, allowlist checks, private bucket protection, or blind-rating redaction.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Deduplicate per-request auth (`getUser()`) and profile queries using `React.cache()`.
- Cache low-churn, non-sensitive server lookups (`resolveRoleUserIds`, `getTmdbMovieDetails`, and `diary-media` signed URLs within half their token lifetime).
- Eliminate duplicate `entries` queries on `/` and `/recap/[year]`, and omit `entry_photos` from timeline queries.
- Eliminate the client `/api/me` mount waterfall by injecting `initialUser` into `<NavShell>` from Server Components, while preserving live updates on `PROFILE_UPDATED_EVENT`.
- Lazy-load `NewEntryForm` inside `LogMovieProvider` so heavy form/cropper code loads only when opening the log modal.
- Add `loading.tsx` skeletons to all remaining authenticated routes.
- Serve TMDB posters directly from `image.tmdb.org` (`unoptimized`) while preserving Next.js `<Image>` layout stability (`fill`, `sizes`, lazy loading).

### Non-Goals
- Migrating the Supabase project from `ap-northeast-1` (Tokyo) to `ap-southeast-1` (Singapore) — infrastructure migration is out of scope for this codebase change.
- Rewriting timeline filtering, facet extraction, or stats aggregation into SQL/PostgreSQL RPCs with per-user entry caching (deferred unless diary volume grows large enough to require it).
- Replacing Next.js App Router SSR with a client-side SPA or adding external cache infrastructure (e.g. Redis).

### Anti-Goals
- **Never** cache `entries` or `ratings` responses across users or share unscoped entry caches that could leak blind partner ratings.
- **Never** make the `diary-media` storage bucket public or expose `SUPABASE_SERVICE_ROLE_KEY` to client components.
- **Never** proxy large private entry photos (up to 10 MB) through Vercel Serverless Functions (would hit Vercel's 4.5 MB response payload limit).
- **Never** trust spoofable request headers for authentication or bypass `isUserAllowlisted()` / RLS checks.

---

## 3. Constraints

1. **Security & Privacy Invariants:**
   - `src/middleware.ts` continues refreshing Supabase sessions and enforcing `isUserAllowlisted(supabase)` before protected routes render.
   - `redactBlindPartnerRating()` remains strictly server-side before filtering, stats computation, or rendering.
   - `isSafeDiaryStoragePath()` continues validating all `diary-media` paths; `getPublicUrl` is never used.
2. **Test Compatibility:**
   - Existing unit tests (`tests/unit/storage.test.ts`, `tests/unit/entries-media.test.ts`, `tests/unit/recap.test.ts`, `tests/unit/middleware.test.ts`, etc.) inject mock Supabase clients into lib helpers (`getSignedMediaUrls(paths, client)`, `getTimelineEntries(params, client)`, etc.). All optimizations must preserve optional `client` injection and avoid breaking or leaking cache state across tests.
3. **Runtime Platform:**
   - Next.js `16.5.0` App Router on Vercel (`sin1`), `React 19.3.1`, `@supabase/ssr`. Keep `middleware.ts` compatible with existing route matchers and tests.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. Basic Bottleneck Removal** | Keep all requests uncached; deduplicate per-request auth/queries, add `loading.tsx`, set `unoptimized` on TMDB images. | Simple and zero stale-cache risk, but private `diary-media` signed URLs still rotate on every render (no browser image caching) and `/entries/[id]` in Thai still blocks on live TMDB fetches. | Rejected (incomplete for image & detail speed) |
| **2. Privacy-Safe Caching + Asset & Navigation Optimization** | Approach 1 **plus** 30-min server caching of 60-min `diary-media` signed URLs (browser-cacheable), 24-hr revalidation on `getTmdbMovieDetails`, cached `resolveRoleUserIds()`, server-injected `NavShell` `initialUser`, and lazy `NewEntryForm` modal. | Solves both navigation latency and image reloading (both TMDB CDN and private Supabase media) without caching user-scoped `entries`/`ratings` or risking blind-rating leaks. | **Selected** |
| **3. Full SQL Pagination/RPC + Per-User Entry Cache** | Move timeline filters, facets, and stats into Postgres SQL/RPCs and cache `entries`/`stats` per `user.id` with `revalidateTag` on every mutation. | Maximum scale for 1,000+ entries, but requires SQL migrations, careful per-user blind-rating cache keys, and exhaustive tag invalidation across every action. | Deferred |

---

## 5. Technical Design

### 5.1 Request-Scoped Auth & Profile Deduplication
- Add a request-scoped helper module (e.g. `src/lib/supabase/request-context.ts` or exports in `src/lib/supabase/server.ts`) using `React.cache()`:
  - `getRequestSupabaseClient()`: caches `createClient()` per RSC request.
  - `getCurrentUser()`: caches `supabase.auth.getUser()` per RSC request so multiple loaders (`page.tsx`, `getTimelineEntries`, `getOnThisDayEntries`, `getDiaryProfiles`, `getNavShellUser`, `getEntryById`, `getDiaryStatsData`) execute at most **one** Auth round-trip per request.
- When callers pass an explicit `client` (such as unit tests), helpers continue using that `client` directly and skip the shared default-client cache.
- Wrap `getDiaryProfiles()` (default-client path) in `React.cache()` so profile + avatar signing runs once per request even when shared across timeline, entry detail, and nav shell.

### 5.2 Caching Role Resolution (`resolveRoleUserIds`)
- Replace the per-request `admin.from("allowed_users")` + `admin.auth.admin.listUsers({ page: 1, perPage: 200 })` call inside `resolveRoleUserIds()` (`src/lib/entries.ts`) with a Next.js `unstable_cache` wrapper:
  - Cache key: `["diary-role-user-ids"]`, `tags: ["diary-roles"]`, `revalidate: 3600` (1 hour).
  - Inside the cached callback, use `createAdminClient()` (which does not read `cookies()`). If `createAdminClient()` returns `null` or throws, return `{ ownerUserId: null, partnerUserId: null }` without throwing.
  - Skip `unstable_cache` when `process.env.NODE_ENV === "test"` or `process.env.VITEST` is set so unit tests stay deterministic.
  - Revalidate `"diary-roles"` tag (`revalidateTag("diary-roles", "max")` — or `revalidateTag` per Next.js 16 signature verified against `node_modules/next/dist/docs/`) only if allowlist/user mapping changes (e.g., auth/settings actions if applicable; note `allowed_users` email/id mapping is static for the two members).

### 5.3 Consolidating Duplicate Queries on `/` and `/recap/[year]`
- **Home (`/`):**
  - Split `ENTRY_SELECT` in `src/lib/entries.ts` into:
    - `TIMELINE_ENTRY_SELECT`: omits `entry_photos (...)` since `getTimelineEntries` sets `includeEntryPhotos: false` and timeline cards do not render entry photos.
    - `ENTRY_DETAIL_SELECT`: keeps `entry_photos (...)` for `getEntryById`.
  - Add a request-scoped loader or shared `React.cache()`d fetch (e.g. `getAllRedactedEntriesForCurrentUser()` when using the default client) or a combined `getHomeTimelineData(params)` helper used by `src/app/page.tsx`:
    - Queries `entries` (with `TIMELINE_ENTRY_SELECT`) **once** per request, runs `redactBlindPartnerRating(row, user.id)` **once** per row, and derives both the paginated/filtered timeline (`getTimelineEntries`) and `On This Day` matches (`selectOnThisDayEntries`) from that same array.
    - Keep `getTimelineEntries()` and `getOnThisDayEntries()` exported with their existing signatures and behavior for standalone callers and tests.
- **Yearly Recap (`/recap/[year]`):**
  - In `src/lib/recap.ts`, update `getYearlyRecap(year, client)` so it does not query `entries` twice (previously once inside `getDiaryStatsData(year, client)` and once inside `getEntriesForYear(year, client)`). Either have `getDiaryStatsData` (or an internal shared helper) return the scoped redacted `DiaryEntry[]` alongside `stats`, then pass those scoped entries into `attachSignedPosterUrls` and `computeRecapHighlights`. Keep `getEntriesForYear` exported unchanged for unit tests.

### 5.4 Server-Injected `NavShell` User & Eliminating Client `/api/me` Waterfall
- Add a request-cached helper `getNavShellUser()` (using `getCurrentUser()`, `getDiaryProfiles()`, and `allowed_users` username fallback when `display_name` is empty) returning `ProfileMenuUser | undefined`.
- Update authenticated Server Component pages (`/`, `/explore`, `/watchlist`, `/stats`, `/settings`, `/recap/[year]`, `/entries/[id]`, `/entries/[id]/edit`, `/entries/new`) to resolve `initialUser` in parallel with page data and pass `<NavShell initialUser={initialUser}>`.
- Update `ProfileMenuToggle` (`src/components/profile-menu-toggle.tsx`):
  - Skip the initial mount `fetch("/api/me")` whenever `initialUser` is provided (eliminating an extra network round-trip on every page load).
  - Always register the `PROFILE_UPDATED_EVENT` listener (even when `initialUser` was provided) and switch active displayed state to the refreshed `/api/me` payload when `PROFILE_UPDATED_EVENT` fires after profile or account-name updates in `/settings`.
  - Retain `/api/me` route and client mount fetch fallback when `initialUser` is omitted (e.g., component tests).

### 5.5 Lazy-Loading `NewEntryForm` Modal Bundle
- In `src/components/log-movie-dialog.tsx`:
  - Replace the static import of `NewEntryForm` with `next/dynamic` (`ssr: false`) showing a compact skeleton fallback while loading.
  - Render `<DynamicNewEntryForm ... />` only when `open` is `true` so initial JS bundles on `/`, `/explore`, `/watchlist`, `/stats`, `/settings`, `/recap/[year]`, and `/entries/[id]` do not include `NewEntryForm`, `PhotoUploader`, or `ImageCropDialog` until the user opens the log modal.

### 5.6 Instant Navigation Skeletons (`loading.tsx`)
- Add route-level `loading.tsx` files following the exact container structure (`<main id="main-content" ...><div role="status">...`) of `src/app/loading.tsx` and `src/app/entries/[id]/loading.tsx` for:
  - `src/app/explore/loading.tsx`
  - `src/app/watchlist/loading.tsx`
  - `src/app/stats/loading.tsx`
  - `src/app/settings/loading.tsx`
  - `src/app/recap/[year]/loading.tsx`
  - `src/app/entries/new/loading.tsx`

### 5.7 Direct TMDB CDN Posters & Movie Details Revalidation
- **Direct TMDB Poster Loading:**
  - Add `unoptimized` to TMDB `<Image>` components across:
    - `src/components/entry-card.tsx`
    - `src/components/watchlist-card.tsx`
    - `src/components/explore-movies-view.tsx` (both grid cards and detail dialog)
    - `src/components/on-this-day-banner.tsx`
    - `src/app/entries/[id]/page.tsx`
    - `src/app/entries/new/new-entry-form.tsx`
    - `src/app/watchlist/add-to-watchlist-form.tsx`
  - Keep `fill`, `sizes`, `alt`, and `priority` (on entry detail hero) so layout stability (no CLS) and browser lazy loading are preserved while `image.tmdb.org` URLs (`w342` / `w500`) load straight from TMDB's CDN instead of Vercel `/_next/image`.
- **TMDB Movie Details Caching (`src/lib/tmdb.ts`):**
  - Add `DETAIL_REVALIDATE_SECONDS = 86400` (24 hours) to `fetchTmdbJson` calls inside `getTmdbMovieDetails()`, matching `exploreTmdbMovies`'s existing `next: { revalidate }` pattern. Keep `searchTmdbMovies()` uncached for fresh interactive search.

### 5.8 Browser-Cacheable Private Media (`diary-media` Signed URL Caching)
- Problem: `createSignedUrls(uniquePaths, 3600)` returns a fresh random `?token=...` on every SSR call, busting browser cache across navigations and requiring a Supabase Storage round-trip to Tokyo every request.
- Design (`src/lib/storage.ts`):
  - Keep `getSignedMediaUrls(paths, client)` enforcing `isSafeDiaryStoragePath` and never calling `getPublicUrl`.
  - When called in production server runtime **without** an explicit injected test client (i.e., `client` is omitted or uses the default request Supabase client, and not in Vitest/test mode):
    - Sign individual or sorted unique paths via `unstable_cache` with `revalidate: 1800` (30 minutes, strictly half of `SIGNED_URL_EXPIRY_SECONDS = 3600` so cached URLs always have at least 30 minutes before expiry) using `createAdminClient()` **only for safe paths already retrieved from RLS-protected queries**.
    - Because every upload path created by `buildDiaryStoragePath()` (`src/lib/storage-shared.ts`) is collision-free (unique UUID/timestamp), caching by `storage_path` never serves stale bytes for a newly uploaded avatar, poster, or photo.
    - When `createAdminClient()` is unavailable (`null`), fall back transparently to `supabase.storage.from(DIARY_MEDIA_BUCKET).createSignedUrls(...)`.
  - When an explicit `client` is passed in unit tests (or in test environments), bypass `unstable_cache` and call `client.storage.from(DIARY_MEDIA_BUCKET).createSignedUrls(uniquePaths, SIGNED_URL_EXPIRY_SECONDS)` directly so all existing unit test mocks and assertions work unchanged.
  - Because `getSignedMediaUrls` returns the **exact same `?token=...` URL** for 30 minutes across requests and routes, browser HTTP caching works for avatars (`ProfileAvatar`), manual posters, and entry photos (`entries/[id]`) with zero extra Vercel bandwidth and no risk of hitting Vercel's 4.5 MB function response limit.

---

## 6. Left to the Builder

- Exact skeleton layout markup for each new `loading.tsx` file (as long as it matches the corresponding page's visual layout, `#main-content` wrapper, and accessibility attributes `aria-busy="true"`, `role="status"`, `sr-only`).
- Whether to wrap `getRequestSupabaseClient` / `getCurrentUser` in a dedicated `src/lib/supabase/request-context.ts` or inside `src/lib/supabase/server.ts`.
- Verification of Next.js 16 `revalidateTag` / `unstable_cache` exact signatures against `node_modules/next/dist/docs/` prior to implementation, plus unit/component/E2E test coverage for the new caching and `ProfileMenuToggle` `PROFILE_UPDATED_EVENT` behavior.
