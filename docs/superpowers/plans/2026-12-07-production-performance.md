# Production Performance Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Speed up production page transitions and image loading on Vercel (`sin1`) + Supabase (`ap-northeast-1`) without weakening RLS, allowlist security, private media access, or blind-rating redaction.

**Architecture:** Deduplicate per-request Supabase auth and profile queries via `React.cache()`, cache low-churn role/TMDB/signed-URL lookups with `unstable_cache` / `fetch` revalidation, consolidate duplicate `entries` queries on `/` and `/recap/[year]`, inject `initialUser` into `<NavShell>` from Server Components, serve TMDB posters directly from `image.tmdb.org` (`unoptimized`), lazy-load `NewEntryForm`, and add `loading.tsx` skeletons to all remaining authenticated routes.

**Tech Stack:** Next.js `16.5.0` (App Router), React `19.3.1` (`cache`), TypeScript, `@supabase/ssr` & `@supabase/supabase-js`, Vitest, React Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-07-production-performance-design.md](../specs/2026-12-07-production-performance-design.md)

## Global Constraints

- Next.js `16.5.0` App Router on Vercel (`sin1`), React `19.3.1`, TypeScript (`strict: true`).
- `src/middleware.ts` continues refreshing Supabase sessions and enforcing `isUserAllowlisted(supabase)` before protected routes render.
- `redactBlindPartnerRating()` remains strictly server-side before filtering, stats computation, or rendering; never cache `entries` or `ratings` across users.
- `isSafeDiaryStoragePath()` validates all `diary-media` paths; `getPublicUrl` is never used; never proxy `diary-media` bytes through Vercel Serverless Functions (4.5 MB limit vs 10 MB photos).
- Preserve optional `client?: SupabaseClient<Database>` parameter on all data helpers (`getSignedMediaUrls`, `getTimelineEntries`, `getOnThisDayEntries`, `getEntryById`, `getDiaryStatsData`, `getEntriesForYear`, `getYearlyRecap`, `getDiaryProfiles`) so unit tests injecting mock clients continue passing deterministically.
- Use Next.js 16 two-argument `revalidateTag(tag, "max")` if calling `revalidateTag` (check `node_modules/next/dist/docs/app/api-reference/functions/revalidateTag.md`).

## Review Focus

- Unit tests injecting mock Supabase clients into `getSignedMediaUrls`, `getTimelineEntries`, or `getYearlyRecap` must bypass `unstable_cache` and execute against the injected mock client cleanly outside Next.js server runtime.
- `ProfileMenuToggle` receiving `initialUser` must skip the initial mount `fetch("/api/me")` while still listening to `PROFILE_UPDATED_EVENT` and updating displayed user info after `/settings` edits.
- Consolidating `entries` queries on `/` (`getHomeDiaryData`) and `/recap/[year]` (`getYearlyRecap`) must still apply `redactBlindPartnerRating(row, user.id)` before deriving `On This Day` entries or yearly stats/highlights.
- Cached `getSignedMediaUrls` must still reject traversal/unsafe paths via `isSafeDiaryStoragePath`, normalize duplicate/unsorted path keys, and never invoke `getPublicUrl`.
- Lazy-loading `NewEntryForm` inside `LogMovieProvider` must still mount the dialog with `inDialog` and `onCancel` wired properly when triggered.

---

### Task 1: Request-Scoped Auth Context & Cached Role Resolution

**Files:**
- Create: `src/lib/supabase/request-context.ts`
- Modify: `src/lib/entries.ts`
- Test: `tests/unit/request-context.test.ts`

**Interfaces:**
- Produces in `src/lib/supabase/request-context.ts`:
  - `getRequestSupabaseClient(): Promise<SupabaseClient<Database>>`
  - `getCurrentUser(client?: SupabaseClient<Database>): Promise<User | null>`
- Consumes from `src/lib/supabase/server.ts`: `createClient()`
- Consumes from `src/lib/supabase/admin.ts`: `createAdminClient()`
- Modifies in `src/lib/entries.ts`:
  - `getDiaryProfiles(client?: SupabaseClient<Database>): Promise<EntryProfile[]>` (delegates default-client calls to `React.cache()`d loader)
  - `resolveRoleUserIds(): Promise<{ ownerUserId: string | null; partnerUserId: string | null }>` (wrapped in `unstable_cache` outside test runtime, `revalidate: 3600`, tag `"diary-roles"`)

- [ ] **Step 1: Write failing unit tests for request-context auth deduplication and cached role resolution**

Create `tests/unit/request-context.test.ts` asserting:
- Calling `getCurrentUser()` multiple times without an explicit `client` invokes `createClient()` and `supabase.auth.getUser()` only once when React's `cache` scopes the request (mock `react`'s `cache` or verify single-call behavior within a React cache wrapper, and verify returning `null` on `authError`).
- Calling `getCurrentUser(explicitClient)` uses `explicitClient.auth.getUser()` directly without calling `createClient()`.
- Calling `resolveRoleUserIds()` resolves `ownerUserId` and `partnerUserId` from `allowed_users` + `admin.auth.admin.listUsers()`, and returns `{ ownerUserId: null, partnerUserId: null }` when `createAdminClient()` returns `null`.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/request-context.test.ts`
Expected: FAIL (`Cannot find module '@/lib/supabase/request-context'`)

- [ ] **Step 3: Implement `src/lib/supabase/request-context.ts` and update `src/lib/entries.ts`**

In `src/lib/supabase/request-context.ts`:
- Export `getRequestSupabaseClient = cache(async () => createClient())`.
- Export `getCurrentUser(client?: SupabaseClient<Database>): Promise<User | null>` using a `cache(async () => ...)` inner function when `client` is omitted and calling `client.auth.getUser()` directly when `client` is provided.

In `src/lib/entries.ts`:
- Detect test runtime via `Boolean(process.env.VITEST || process.env.NODE_ENV === "test")`.
- Wrap `fetchRoleUserIdsUncached` in `unstable_cache(..., ["diary-role-user-ids"], { tags: ["diary-roles"], revalidate: 3600 })` when outside test runtime; call directly inside test runtime.
- Add `getCachedDiaryProfiles = cache(async () => loadDiaryProfiles(await getRequestSupabaseClient()))` and have `getDiaryProfiles(client?)` call `getCachedDiaryProfiles()` when `client === undefined`.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/unit/request-context.test.ts tests/unit/entries-media.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/request-context.ts src/lib/entries.ts tests/unit/request-context.test.ts
git commit -m "perf(auth): deduplicate request auth/profiles and cache role resolution"
```

---

### Task 2: Server-Cached Signed Media URLs (`diary-media`)

**Files:**
- Modify: `src/lib/storage.ts`
- Modify: `src/lib/entries.ts`, `src/lib/recap.ts`, `src/lib/watchlist.ts`, `src/app/settings/page.tsx`, `src/app/entries/new/page.tsx`, `src/app/api/me/route.ts`
- Test: `tests/unit/storage.test.ts`

**Interfaces:**
- Produces in `src/lib/storage.ts`:
  - `export const SIGNED_URL_CACHE_TTL_SECONDS = 1800;`
  - `export interface GetSignedMediaUrlsOptions { useServerCache?: boolean }`
  - `export async function getSignedMediaUrls(paths: string[], client?: SupabaseClient<Database>, options?: GetSignedMediaUrlsOptions): Promise<Record<string, string>>`

- [ ] **Step 1: Add failing unit tests in `tests/unit/storage.test.ts`**

Add a `describe("getSignedMediaUrls with useServerCache", ...)` block testing:
- Rejects unsafe paths (`../secret.jpg`) and deduplicates/sorts paths before signing.
- Never calls `getPublicUrl`.
- When `createAdminClient()` is available and `useServerCache: true`, returns signed URLs via admin storage `createSignedUrls(paths, SIGNED_URL_EXPIRY_SECONDS)` (mocking `unstable_cache` in test or invoking the shared cache helper directly so repeated calls with identical paths reuse cached URLs without re-calling `createSignedUrls`).
- When `createAdminClient()` returns `null`, falls back cleanly to `client.storage.from(DIARY_MEDIA_BUCKET).createSignedUrls(...)`.

- [ ] **Step 2: Run storage unit tests to verify failure**

Run: `npx vitest run tests/unit/storage.test.ts`
Expected: FAIL (`SIGNED_URL_CACHE_TTL_SECONDS` undefined / `useServerCache` unsupported)

- [ ] **Step 3: Implement cached signing in `src/lib/storage.ts` and opt in server callers**

In `src/lib/storage.ts`:
- Export `SIGNED_URL_CACHE_TTL_SECONDS = 1800` (strictly half of `SIGNED_URL_EXPIRY_SECONDS = 3600`).
- Determine `shouldUseCache = (options?.useServerCache ?? client === undefined) && !isTestRuntime()`.
- When `shouldUseCache` is true and `createAdminClient()` is non-null: sort `uniquePaths`, build a deterministic cache key from the path list (or sign each path via `unstable_cache(async (path: string) => ..., ["diary-media-signed-url"], { tags: ["diary-media"], revalidate: SIGNED_URL_CACHE_TTL_SECONDS })` — signing per-path or batch-cached via `Promise.all` guarantees individual avatar/poster paths stay cached across different page combinations!). Sign via `admin.storage.from(DIARY_MEDIA_BUCKET).createSignedUrls([path], SIGNED_URL_EXPIRY_SECONDS)`. Fall back to `client` (or `getRequestSupabaseClient()`) if `createAdminClient()` returns `null`.
- Update server callers that already pass `supabase` (`getTimelineEntries`, `getEntryById`, `getDiaryProfiles`, `getOnThisDayEntries`, `getEntriesForYear`, `getActiveWatchlist`, `settings/page.tsx`, `entries/new/page.tsx`, `api/me/route.ts`) so that when the caller did **not** inject an external test `client`, `getSignedMediaUrls(paths, supabase, { useServerCache: true })` is used, while explicit test `client` calls preserve `{ useServerCache: false }`.

- [ ] **Step 4: Run storage, entries-media, recap, and watchlist tests**

Run: `npx vitest run tests/unit/storage.test.ts tests/unit/entries-media.test.ts tests/unit/recap.test.ts tests/unit/watchlist.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/lib/entries.ts src/lib/recap.ts src/lib/watchlist.ts src/app/settings/page.tsx src/app/entries/new/page.tsx src/app/api/me/route.ts tests/unit/storage.test.ts
git commit -m "perf(storage): cache diary-media signed URLs for browser HTTP caching"
```

---

### Task 3: Consolidate Duplicate Queries on `/` and `/recap/[year]`

**Files:**
- Modify: `src/lib/entries.ts`, `src/lib/stats.ts`, `src/lib/recap.ts`, `src/app/page.tsx`
- Test: `tests/unit/home-consolidation.test.ts`, `tests/unit/recap.test.ts`

**Interfaces:**
- Produces in `src/lib/entries.ts`:
  - `TIMELINE_ENTRY_SELECT` (omits `entry_photos`) vs `ENTRY_DETAIL_SELECT` (includes `entry_photos`)
  - `getHomeDiaryData(params?: TimelineQueryParams & { monthDay?: string }, client?: SupabaseClient<Database>): Promise<{ timeline: TimelineEntriesResult; onThisDayEntries: OnThisDayEntry[] }>` (or returns `onThisDayEntries` computed from the same redacted rows; keep `OnThisDayEntry` type compatible with `src/lib/recap.ts`)
- Produces in `src/lib/stats.ts`:
  - `DiaryStatsData` optionally includes or internal helper returns `scopedEntries` so `getYearlyRecap` avoids re-querying `entries` for `year`

- [ ] **Step 1: Write failing tests for consolidated `/` and `/recap/[year]` queries**

In `tests/unit/home-consolidation.test.ts`:
- Mock a Supabase client tracking `.from("entries")` call count and `.select(...)` string.
- Assert `getHomeDiaryData({ pageSize: 20, monthDay: "12-07" }, mockClient)`:
  - Calls `.from("entries")` **exactly once** (not twice).
  - Uses a select projection without `entry_photos`.
  - Applies `redactBlindPartnerRating` before both timeline filtering and `onThisDayEntries` projection (a blind entry unrated by current user has `partnerRating.score === null` and `isHidden === true` in both `timeline.entries` and `onThisDayEntries`).

In `tests/unit/recap.test.ts`:
- Add a test asserting `getYearlyRecap(2025, mockClient)` calls `.from("entries")` **exactly once** (not twice) while returning `entries`, `stats`, and highlights.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/home-consolidation.test.ts tests/unit/recap.test.ts`
Expected: FAIL (`getHomeDiaryData` not exported / `entries` queried twice in `getYearlyRecap`)

- [ ] **Step 3: Implement query consolidation in `src/lib/entries.ts`, `src/lib/stats.ts`, `src/lib/recap.ts`, and `src/app/page.tsx`**

- In `src/lib/entries.ts`:
  - Split `ENTRY_SELECT` into `TIMELINE_ENTRY_SELECT` (no `entry_photos`) and `ENTRY_DETAIL_SELECT` (keeps `entry_photos`).
  - Use `getCurrentUser(client)` and `getRequestSupabaseClient()` when `client` is omitted.
  - Implement `getHomeDiaryData` sharing the single `entries` query + `redactBlindPartnerRating` pass to compute both `timeline` (paginated, facets, signed media) and `onThisDayEntries` (signing any private poster paths on matched prior-year entries if not already signed).
  - Note: reuse `selectOnThisDayEntries` logic (or extract pure `selectOnThisDayEntries` / `attachSignedPosterUrls` into shared helper to avoid circular imports between `entries.ts` and `recap.ts`!).
- In `src/lib/stats.ts` & `src/lib/recap.ts`:
  - Use `getCurrentUser(client)` and `getRequestSupabaseClient()` when `client` is omitted.
  - Extract a shared helper `loadStatsAndYearEntries(year?, client?)` (or include `entries` in an internal helper called by `getDiaryStatsData` and `getYearlyRecap`) so `getYearlyRecap(year, client)` queries `entries` **once**, filters `scopedEntries` to `year`, signs poster URLs for `scopedEntries`, and computes `stats` + `highlights`.
- Update `src/app/page.tsx` to call `getHomeDiaryData(...)` in `Promise.all([getServerLocale(), getHomeDiaryData(...)])`.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/unit/home-consolidation.test.ts tests/unit/recap.test.ts tests/unit/entries-media.test.ts tests/unit/stats.test.ts tests/unit/blind-rating.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/entries.ts src/lib/stats.ts src/lib/recap.ts src/app/page.tsx tests/unit/home-consolidation.test.ts tests/unit/recap.test.ts
git commit -m "perf(queries): consolidate duplicate entries queries on home and recap"
```

---

### Task 4: Server-Injected `NavShell` User & Eliminating Mount `/api/me` Fetch

**Files:**
- Create: `src/lib/nav-user.ts`
- Modify: `src/components/profile-menu-toggle.tsx`
- Modify: `src/app/page.tsx`, `src/app/explore/page.tsx`, `src/app/watchlist/page.tsx`, `src/app/stats/page.tsx`, `src/app/settings/page.tsx`, `src/app/recap/[year]/page.tsx`, `src/app/entries/[id]/page.tsx`, `src/app/entries/[id]/edit/page.tsx`, `src/app/entries/new/page.tsx`
- Test: `tests/components/profile-menu-toggle.test.tsx`

**Interfaces:**
- Produces in `src/lib/nav-user.ts`:
  - `getNavShellUser(client?: SupabaseClient<Database>): Promise<ProfileMenuUser | undefined>` (wrapped in `React.cache()` when `client` omitted; reuses `getCurrentUser()`, `getDiaryProfiles()`, and `allowed_users.username` fallback when `profile.display_name` is blank)

- [ ] **Step 1: Add failing test in `tests/components/profile-menu-toggle.test.tsx`**

Add a test `"skips initial /api/me fetch when initialUser is provided, and still refreshes on PROFILE_UPDATED_EVENT"`:
- Stub global `fetch` with a mock returning `{ displayName: "Updated Name", email: "srikaew@gmail.com", avatarUrl: null, accentColor: "#4A7C7C" }`.
- Render `<ProfileMenuToggle initialUser={{ displayName: "Initial Name", email: "srikaew@gmail.com" }} />`.
- Assert `fetchMock` has **not** been called on mount and trigger displays `"Initial Name"`.
- Dispatch `new Event(PROFILE_UPDATED_EVENT)` on `window`.
- Assert `fetchMock` was called once with `"/api/me"` and trigger updates to `"Updated Name"`.

- [ ] **Step 2: Run component test to verify failure**

Run: `npx vitest run tests/components/profile-menu-toggle.test.tsx`
Expected: FAIL (`PROFILE_UPDATED_EVENT` doesn't update `activeUser` when `initialUser` is passed)

- [ ] **Step 3: Create `src/lib/nav-user.ts`, update `ProfileMenuToggle`, and pass `initialUser` from all authenticated pages**

- In `src/lib/nav-user.ts`:
  - Derive `ProfileMenuUser` using `getCurrentUser()`, `getDiaryProfiles()`, and (only if `profile?.display_name` is blank and `user.email` is present) `allowed_users.username` lookup; cache per request via `React.cache()`.
- In `src/components/profile-menu-toggle.tsx`:
  - Track `const activeUser = fetchedUser ?? initialUser ?? DEFAULT_USER;` (so once `PROFILE_UPDATED_EVENT` fetches `/api/me`, `fetchedUser` overrides `initialUser`!).
  - In `useEffect`: only call `loadProfile()` immediately on mount when `!initialUser`, and **always** register the `PROFILE_UPDATED_EVENT` listener so `/settings` updates refresh the pill live.
- Update all 9 authenticated pages (`/`, `/explore`, `/watchlist`, `/stats`, `/settings`, `/recap/[year]`, `/entries/[id]`, `/entries/[id]/edit`, `/entries/new`) to resolve `getNavShellUser()` in their existing `Promise.all(...)` (and reuse `getCurrentUser()` instead of raw `supabase.auth.getUser()`) and pass `<NavShell initialUser={navUser}>`.

- [ ] **Step 4: Run component tests to verify pass**

Run: `npx vitest run tests/components/profile-menu-toggle.test.tsx tests/components/nav-shell.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/nav-user.ts src/components/profile-menu-toggle.tsx src/app/page.tsx src/app/explore/page.tsx src/app/watchlist/page.tsx src/app/stats/page.tsx src/app/settings/page.tsx src/app/recap/\[year\]/page.tsx src/app/entries/\[id\]/page.tsx src/app/entries/\[id\]/edit/page.tsx src/app/entries/new/page.tsx tests/components/profile-menu-toggle.test.tsx
git commit -m "perf(nav): inject server NavShell user and avoid mount /api/me waterfall"
```

---

### Task 5: Direct TMDB CDN Posters & Movie Details Revalidation

**Files:**
- Modify: `src/lib/tmdb.ts`
- Modify: `src/components/entry-card.tsx`, `src/components/watchlist-card.tsx`, `src/components/explore-movies-view.tsx`, `src/components/on-this-day-banner.tsx`, `src/app/entries/[id]/page.tsx`, `src/app/entries/new/new-entry-form.tsx`, `src/app/watchlist/add-to-watchlist-form.tsx`
- Test: `tests/unit/tmdb.test.ts`, `tests/components/entry-card.test.tsx`

**Interfaces:**
- Modifies in `src/lib/tmdb.ts`:
  - `const DETAIL_REVALIDATE_SECONDS = 86400;` passed to `fetchTmdbJson(..., DETAIL_REVALIDATE_SECONDS)` inside `getTmdbMovieDetails()`

- [ ] **Step 1: Add failing tests in `tests/unit/tmdb.test.ts` and `tests/components/entry-card.test.tsx`**

- In `tests/unit/tmdb.test.ts`: inside `getTmdbMovieDetails` test, assert `mockFetch` was called with `{ next: { revalidate: 86400 } }` in `RequestInit`.
- In `tests/components/entry-card.test.tsx`: assert that when `movie.poster_path` is `"/poster.jpg"`, the rendered `<img>` `src` is directly `"https://image.tmdb.org/t/p/w342/poster.jpg"` (not `/_next/image`).

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/tmdb.test.ts tests/components/entry-card.test.tsx`
Expected: FAIL (`next.revalidate` undefined in `fetch` options / `src` rewritten by `next/image` mock or optimizer)

- [ ] **Step 3: Implement `DETAIL_REVALIDATE_SECONDS` in `src/lib/tmdb.ts` and add `unoptimized` on TMDB `<Image>` elements**

- In `src/lib/tmdb.ts`: define `const DETAIL_REVALIDATE_SECONDS = 86400;` and pass it as the 3rd argument to both `fetchTmdbJson` calls in `getTmdbMovieDetails()`.
- Pass `unoptimized` on TMDB poster `<Image>` components in:
  - `src/components/entry-card.tsx` (already has `unoptimized={isSignedPoster}` -> change to `unoptimized` since both TMDB and signed posters skip `/_next/image`)
  - `src/components/watchlist-card.tsx`
  - `src/components/explore-movies-view.tsx` (grid card `<Image>` and detail dialog `<Image>`)
  - `src/components/on-this-day-banner.tsx` (`unoptimized`)
  - `src/app/entries/[id]/page.tsx` (`unoptimized`)
  - `src/app/entries/new/new-entry-form.tsx` (`unoptimized`)
  - `src/app/watchlist/add-to-watchlist-form.tsx` (`unoptimized`)

- [ ] **Step 4: Run TMDB and card component tests**

Run: `npx vitest run tests/unit/tmdb.test.ts tests/unit/tmdb-explore.test.ts tests/components/entry-card.test.tsx tests/components/watchlist-card.test.tsx tests/components/explore-movies-view.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/tmdb.ts src/components/entry-card.tsx src/components/watchlist-card.tsx src/components/explore-movies-view.tsx src/components/on-this-day-banner.tsx src/app/entries/\[id\]/page.tsx src/app/entries/new/new-entry-form.tsx src/app/watchlist/add-to-watchlist-form.tsx tests/unit/tmdb.test.ts tests/components/entry-card.test.tsx
git commit -m "perf(tmdb): serve TMDB posters directly from CDN and cache movie details"
```

---

### Task 6: Lazy-Loading `NewEntryForm` Modal & Route `loading.tsx` Skeletons

**Files:**
- Modify: `src/components/log-movie-dialog.tsx`
- Modify: `tests/components/log-movie-dialog.test.tsx`
- Create: `src/app/explore/loading.tsx`, `src/app/watchlist/loading.tsx`, `src/app/stats/loading.tsx`, `src/app/settings/loading.tsx`, `src/app/recap/[year]/loading.tsx`, `src/app/entries/new/loading.tsx`
- Test: `tests/components/loading-skeletons.test.tsx`

**Interfaces:**
- `src/components/log-movie-dialog.tsx`: keeps exported `LogMovieProvider` and `LogMovieTrigger` signatures unchanged; dynamically imports `NewEntryForm` with `next/dynamic(..., { ssr: false })` and mounts it only when `open` is `true`.

- [ ] **Step 1: Write failing tests in `tests/components/loading-skeletons.test.tsx` and update `tests/components/log-movie-dialog.test.tsx` for async modal content**

- Create `tests/components/loading-skeletons.test.tsx` importing default exports from all 6 new `loading.tsx` files, rendering each, and asserting `screen.getByRole("status")` and `#main-content` (`aria-busy="true"`).
- Update `tests/components/log-movie-dialog.test.tsx` line 63 to `await within(dialog).findByText("1. Choose the film")` (async resolution of `next/dynamic`) and verify `NewEntryForm` is NOT rendered in the DOM while `open` is false.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/components/loading-skeletons.test.tsx tests/components/log-movie-dialog.test.tsx`
Expected: FAIL (missing `loading.tsx` files)

- [ ] **Step 3: Implement lazy `NewEntryForm` in `src/components/log-movie-dialog.tsx` and create the 6 `loading.tsx` skeleton files**

- In `src/components/log-movie-dialog.tsx`:
  - Replace static `NewEntryForm` import with `dynamic(() => import("@/app/entries/new/new-entry-form").then((mod) => mod.NewEntryForm), { ssr: false, loading: () => <div className="space-y-4 py-4">...<Skeleton .../></div> })`.
  - Render `<DynamicNewEntryForm ... />` conditionally inside `{open ? ... : null}` inside `<DialogContent>`.
- Create accessible `loading.tsx` skeletons matching each page's layout inside `<main id="main-content" tabIndex={-1} aria-busy="true" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6">` with `<div role="status">` and `sr-only` text for:
  - `src/app/explore/loading.tsx`
  - `src/app/watchlist/loading.tsx`
  - `src/app/stats/loading.tsx`
  - `src/app/settings/loading.tsx`
  - `src/app/recap/[year]/loading.tsx`
  - `src/app/entries/new/loading.tsx`

- [ ] **Step 4: Run component tests to verify pass**

Run: `npx vitest run tests/components/loading-skeletons.test.tsx tests/components/log-movie-dialog.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/log-movie-dialog.tsx src/app/explore/loading.tsx src/app/watchlist/loading.tsx src/app/stats/loading.tsx src/app/settings/loading.tsx src/app/recap/\[year\]/loading.tsx src/app/entries/new/loading.tsx tests/components/loading-skeletons.test.tsx tests/components/log-movie-dialog.test.tsx
git commit -m "perf(nav): lazy-load log movie modal form and add route loading skeletons"
```

---

### Task 7: Full Verification

**Files:**
- None (verification only)

- [ ] **Step 1: Run TypeScript typecheck**

Run: `npm run typecheck`
Expected: Exit code 0 with zero type errors.

- [ ] **Step 2: Run ESLint**

Run: `npm run lint`
Expected: Exit code 0 with zero lint errors.

- [ ] **Step 3: Run full Vitest suite (unit + component + static RLS checks)**

Run: `npm test`
Expected: All test files pass without skipped/failing assertions.

- [ ] **Step 4: Run production Next.js build**

Run: `npm run build`
Expected: Production build completes cleanly with exit code 0, verifying all routes, `loading.tsx` files, and dynamic imports bundle properly.
