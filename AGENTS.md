<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Where to start

- For diary writes, start at [entry actions](<src/app/(app)/entries/actions.ts>). For Explore, start at the [Explore API route](src/app/api/tmdb/explore/route.ts) and [shared TMDB code](src/lib/tmdb/).
- For access checks, start at [the page proxy](src/proxy.ts), [API auth](src/lib/supabase/api-auth.ts), or [Supabase migrations](supabase/migrations/), depending on the layer being changed.
- See [Project Structure](README.md#project-structure) for the rest of the repo.

## Project rules

- Keep diary creation and edits atomic through the existing database RPCs. Preserve watch dates as calendar dates and identify TMDB titles by both media type and ID.
- Put shared UI text in [`src/lib/copy.ts`](src/lib/copy.ts).

## Verification

- Before handing off code changes, run the relevant checks from [Verification](README.md#verification). Run the live RLS tests for changes to row-level access and report any checks you could not run.

## Git branches

- Use `main` as the primary branch and the base branch for pull requests.
- Start new work from the latest `origin/main`. Use `feat/<short-description>` for features and enhancements, and `fix/<short-description>` for bug fixes. Use lowercase, hyphen-separated descriptions.
- If a branch already exists for the task, continue on it. Preserve existing user changes when switching branches.
- Before committing or opening a pull request, review the diff and run the relevant checks. Include only changes for the task.
- Commit, push, open a pull request, or merge when the user requests that outcome. A pull request request includes the commits and push needed to open it. Merge only when requested, and delete merged task branches when cleanup is authorized.
