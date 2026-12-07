# Romantic Memory-Book Copy Harmonization — Short Design Spec

Date: 2026-12-07  
Scope: Small change (UI wording & copy centralization only; no schema, API, or layout changes)

## Intent & Why

Movie Diary is a private two-person app used by a couple, yet much of the current copy still uses clinical or cinema-industry terms (`"Log a movie"`, `"Screening details"`, `"First Screening"`, `"Co-viewer"`). Aligning the copy to a **warm, nostalgic memory-book tone** (`"Save a memory"`, `"Memory details"`, `"Partner"`) makes the app feel personal and cohesive with existing phrases like `"Private Cinema Journal"` and `"Shared memory"`, while keeping navigation, search, and stats immediately scannable.

## Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Replace transactional `"log"` / `"screening"` / `"co-viewer"` wording with warm memory-book English across Diary, Entry Form/Detail, Explore, Watchlist, Stats, Recap, and Settings.
  - Centralize remaining hardcoded UI strings in `src/app/` and `src/components/` into `src/lib/i18n.ts` (`en` dictionary) so all user-facing copy lives in one place.
- **Non-Goals:**
  - Rewriting structural labels (`Diary`, `Explore`, `Watchlist`, `Stats`, `Settings`, `Total Movies`, `Hours Watched`) into poetic metaphors that hurt clarity.
  - Changing E2E/form submit accessibility names where doing so adds churn without improving UX (`"Save entry"`, `"Save changes"`, `"Mark as watched"`, `"Search movies"`, `"Username or Email"` / `"Account name"`).
- **Anti-Goals:**
  - Overly cheesy/melodramatic copy that feels awkward on everyday use, or leaving hardcoded duplicate copy scattered outside `src/lib/i18n.ts`.

## Approaches Considered

1. **Approach A — Harmonize Diary & Memory Copy + Centralize Hardcoded Strings (Chosen):** Soften `"log"` / `"screening"` / `"co-viewer"` copy across every page into a warm memory-book voice, move hardcoded JSX strings into `src/lib/i18n.ts`, and preserve clear structural labels (`Total Movies`, `Watchlist`, `Search movies`, `"Save entry"`). Minimal test updates needed (`explore-movies-view.test.tsx`, `stats-charts.test.tsx`, `stats.test.ts` if fallback string checked).
2. **Approach B — Swap Core `"Log a movie"` CTAs Only:** Fastest, almost zero test impact, but leaves `"Screening details"`, `"First Screening"`, `"Co-viewer"`, and hardcoded page strings sounding clinical alongside `"Save a memory"`.
3. **Approach C — Full Literary Rebrand:** Rename nav/stats/empty states completely (`Shared Memories`, `Playful Debates`, etc.). Rejected because it reduces instant readability in Stats/Explore and breaks many existing unit/E2E assertions unnecessarily.

## Copy Mapping & Architecture

All user-facing UI strings live in `src/lib/i18n.ts` (`Dictionary` + `en`), consumed via `getDictionary()` in Server Components and `useI18n()` in Client Components.

| Area | File(s) | Current | Proposed (`Warm Memory Book`) |
| --- | --- | --- | --- |
| Home & On This Day | `src/lib/i18n.ts`, `src/components/on-this-day-banner.tsx` | `Log a movie` / `Log your first movie` / `Screenings from this date in years past` / `No screenings match...` | `Save a memory` / `Save your first memory` / `Memories from this date in years past` / `No memories match...` |
| Entry Form & Dialog | `src/lib/i18n.ts`, `src/components/log-movie-dialog.tsx` | `Log a movie` / `1. Choose the film` / `2. Screening details` / `...from the screening` | `Save a memory` / `1. What did you watch?` / `2. Memory details` / `...from this watch` / `Write a shared memory from this night together...` |
| Entry Detail & Rating | `src/lib/i18n.ts`, `src/app/entries/[id]/page.tsx` | `Log rewatch` / `Co-viewer` / `...for this screening.` / `Add one` & `Manage photos` (hardcoded) | `Save a rewatch` / `Partner` / `...for this watch yet.` / move `addSharedMemory` & `managePhotos` to `dict.entryDetail` |
| Explore | `src/lib/i18n.ts`, `src/components/explore-movies-view.tsx` | `Log movie` (card & dialog CTA) | `Save memory` (keeps `+ Watchlist` and `In Watchlist`) |
| Watchlist | `src/lib/i18n.ts`, `src/app/watchlist/add-to-watchlist-form.tsx` | Mix of `dict.watchlist` and hardcoded card title/labels/manual placeholders | Unify subtitle (`...turn any pick into a memory in one tap.`) and pull form labels from `dict.watchlist` |
| Stats & Charts | `src/lib/i18n.ts`, `src/app/stats/page.tsx`, `src/components/stats-charts.tsx`, `src/lib/stats.ts` | `Your screening rhythm over time` / `Favorite Screening Places` / `Co-viewer` / hardcoded empty states | `Your movie nights over time` / `Favorite Watch Spots` / `Partner` / `Save your first memory together to unlock stats and charts.` / centralize empty chart & list states in `dict.stats` |
| Yearly Recap | `src/lib/i18n.ts`, `src/app/recap/[year]/page.tsx` | `First Screening` / `Last Screening` / `screenings` / hardcoded empty year state | `First Watch` / `Latest Watch` / `watches` / `No memories saved for {year} yet` (in `dict.recap`) |
| Settings | `src/lib/i18n.ts` | `Signed in to your private two-person Movie Diary.` | `Signed in to your private diary for two.` |

## Verification & Open Work

- Update component/unit tests whose assertions check replaced strings (`tests/components/explore-movies-view.test.tsx`, `tests/unit/stats-charts.test.tsx`, `tests/unit/stats.test.ts`, and any `log-movie-dialog.test.tsx` expectations if applicable).
- Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` after implementation before committing.
