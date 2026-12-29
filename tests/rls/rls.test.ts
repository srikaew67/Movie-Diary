// @vitest-environment node

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "@/types/database";

const PROJECT_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const MIGRATION_PATH = `${PROJECT_ROOT}supabase/migrations/0001_initial_schema.sql`;
const RATING_SCALE_MIGRATION_PATH = `${PROJECT_ROOT}supabase/migrations/0003_rating_scale_0_to_5.sql`;
const RPC_MIGRATION_PATH = `${PROJECT_ROOT}supabase/migrations/0006_timeline_and_stats_rpcs.sql`;
const WATCHLIST_RPC_MIGRATION_PATH = `${PROJECT_ROOT}supabase/migrations/0009_atomic_watchlist_link.sql`;
const DROP_BLIND_RATING_MIGRATION_PATH = `${PROJECT_ROOT}supabase/migrations/0010_drop_blind_rating.sql`;
const SEED_PATH = `${PROJECT_ROOT}supabase/seed.sql`;

const PUBLIC_TABLES = [
  "allowed_users",
  "profiles",
  "movies",
  "entries",
  "ratings",
  "entry_photos",
  "watchlist",
] as const satisfies readonly (keyof Database["public"]["Tables"])[];

const CRUD_OPERATIONS = ["select", "insert", "update", "delete"] as const;

// ---------------------------------------------------------------------------
// Static contract checks: these always run, even without Docker/Supabase, and
// keep the SQL migration reviewable in local development.
// ---------------------------------------------------------------------------

describe("Supabase SQL contract (static)", () => {
  let migration = "";
  let ratingScaleMigration = "";
  let seed = "";

  beforeAll(() => {
    migration = readFileSync(MIGRATION_PATH, "utf8");
    ratingScaleMigration = readFileSync(RATING_SCALE_MIGRATION_PATH, "utf8");
    seed = readFileSync(SEED_PATH, "utf8");
  });

  it("creates all seven app tables with row level security enabled", () => {
    for (const table of PUBLIC_TABLES) {
      expect(migration, `missing table public.${table}`).toMatch(
        new RegExp(`create table\\s+public\\.${table}\\b`, "i"),
      );
      expect(migration, `RLS is not enabled for public.${table}`).toMatch(
        new RegExp(
          `alter table\\s+public\\.${table}\\s+enable row level security`,
          "i",
        ),
      );
    }
  });

  it("defines the score CHECK, date column, defaults, and unique rating", () => {
    expect(migration).toMatch(
      /check\s*\(\s*score\s*>=\s*0\s+and\s+score\s*<=\s*10\s+and\s+mod\s*\(\s*score\s*\*\s*10\s*,\s*5\s*\)\s*=\s*0\s*\)/i,
    );
    expect(ratingScaleMigration).toMatch(
      /check\s*\(\s*score\s*>=\s*0\s+and\s+score\s*<=\s*5\s+and\s+mod\s*\(\s*score\s*\*\s*10\s*,\s*5\s*\)\s*=\s*0\s*\)/i,
    );
    expect(migration).toMatch(/watched_on\s+date\s+not null/i);
    expect(migration).toMatch(
      /blind_rating\s+boolean\s+not null\s+default false/i,
    );
    expect(migration).toMatch(/unique\s*\(\s*entry_id\s*,\s*user_id\s*\)/i);
  });

  it("defines a security-definer allowlist helper with a pinned search path", () => {
    expect(migration).toMatch(
      /create\s+(?:or\s+replace\s+)?function\s+public\.is_allowed_user\s*\(\s*\)/i,
    );
    expect(migration).toMatch(/security definer/i);
    expect(migration).toMatch(/set\s+search_path\s*=\s*public/i);
    expect(migration).toMatch(/allowed_users/i);
    expect(migration).toMatch(/auth\.jwt\(\)\s*->>\s*'email'/i);
  });

  it("defines SELECT/INSERT/UPDATE/DELETE policies for every app table", () => {
    for (const table of PUBLIC_TABLES) {
      for (const operation of CRUD_OPERATIONS) {
        expect(
          migration,
          `missing ${operation} policy for public.${table}`,
        ).toMatch(
          new RegExp(
            `create policy\\s+${table}_${operation}\\s+on\\s+public\\.${table}\\s+for\\s+${operation}\\b`,
            "i",
          ),
        );
      }
    }
  });

  it("creates the private diary-media bucket and scoped storage policies", () => {
    expect(migration).toMatch(/insert into storage\.buckets/i);
    expect(migration).toMatch(/'diary-media'/i);
    expect(migration).toMatch(/on conflict\s*\(\s*id\s*\)\s*do nothing/i);
    expect(migration).toMatch(
      /values\s*\(\s*'diary-media'\s*,\s*'diary-media'\s*,\s*false\s*\)/i,
    );

    for (const operation of ["select", "insert", "delete"] as const) {
      expect(migration, `missing storage ${operation} policy`).toMatch(
        new RegExp(
          `create policy\\s+diary_media_${operation}\\s+on\\s+storage\\.objects\\s+for\\s+${operation}\\b`,
          "i",
        ),
      );
      expect(migration).toMatch(
        new RegExp(
          `bucket_id\\s*=\\s*'diary-media'\\s+and\\s+public\\.is_allowed_user\\(\\)`,
          "i",
        ),
      );
    }
  });

  it("seeds exactly the two permitted emails, not the unauthorized test user", () => {
    expect(seed).toMatch(/insert into\s+public\.allowed_users/i);
    expect(seed).toMatch(/owner@moviediary\.test/i);
    expect(seed).toMatch(/partner@moviediary\.test/i);
    expect(seed).not.toMatch(/stranger@moviediary\.test/i);
  });

  it("defines idempotent SECURITY INVOKER timeline and stats RPCs with pinned search_path and blind_rating protection", () => {
    const rpcMigration = readFileSync(RPC_MIGRATION_PATH, "utf8");

    expect(rpcMigration).toMatch(
      /create index if not exists\s+entries_watched_created_idx\b/i,
    );
    expect(rpcMigration).toMatch(
      /create index if not exists\s+movies_genres_gin_idx\b/i,
    );
    expect(rpcMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.get_timeline_page_data\s*\(/i,
    );
    expect(rpcMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.get_diary_stats_summary\s*\(/i,
    );
    expect(rpcMigration).toMatch(/security invoker/i);
    expect(rpcMigration).toMatch(/set\s+search_path\s*=\s*public/i);
    expect(rpcMigration).toMatch(/blind_rating/i);
    expect(rpcMigration).toMatch(/grant execute on function[\s\S]*to authenticated/i);
    expect(rpcMigration).not.toMatch(/security definer/i);
  });

  it("defines atomic SECURITY INVOKER watchlist linking RPC with movie_id and null watched_entry_id guards", () => {
    const watchlistRpcMigration = readFileSync(
      WATCHLIST_RPC_MIGRATION_PATH,
      "utf8",
    );

    expect(watchlistRpcMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.create_diary_entry_from_watchlist\s*\(/i,
    );
    expect(watchlistRpcMigration).toMatch(/security invoker/i);
    expect(watchlistRpcMigration).toMatch(/set\s+search_path\s*=\s*''/i);
    expect(watchlistRpcMigration).toMatch(/public\.create_diary_entry\s*\(/i);
    expect(watchlistRpcMigration).toMatch(/movie_id\s*=\s*p_movie_id/i);
    expect(watchlistRpcMigration).toMatch(/watched_entry_id\s+is\s+null/i);
    expect(watchlistRpcMigration).toMatch(/raise\s+exception/i);
    expect(watchlistRpcMigration).toMatch(
      /revoke\s+all\s+on\s+function\s+public\.create_diary_entry_from_watchlist[\s\S]*from\s+public,\s*anon,\s*authenticated,\s*service_role/i,
    );
    expect(watchlistRpcMigration).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.create_diary_entry_from_watchlist[\s\S]*to\s+authenticated/i,
    );
    expect(watchlistRpcMigration).not.toMatch(/security definer/i);
  });

  it("drops entries.blind_rating and updates RPCs cleanly in 0010_drop_blind_rating.sql", () => {
    const dropMigration = readFileSync(DROP_BLIND_RATING_MIGRATION_PATH, "utf8");

    expect(dropMigration).toMatch(
      /alter table public\.entries drop column if exists blind_rating/i,
    );
    expect(dropMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.create_diary_entry\s*\(/i,
    );
    expect(dropMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.create_diary_entry_from_watchlist\s*\(/i,
    );
    expect(dropMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.update_diary_entry\s*\(/i,
    );
    expect(dropMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.get_timeline_page_data\s*\(/i,
    );
    expect(dropMigration).toMatch(
      /create\s+or\s+replace\s+function\s+public\.get_diary_stats_summary\s*\(/i,
    );
    expect(dropMigration).not.toMatch(/security definer/i);
  });
});

// ---------------------------------------------------------------------------
// Live RLS suite. Requires a running Supabase instance (CI uses the local
// stack). Locally, without Docker/CLI, it is skipped explicitly, never faked.
// ---------------------------------------------------------------------------

const SUPABASE_URL = process.env.SUPABASE_TEST_URL ?? "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? "";
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? "";
const LIVE_SUITE_ENABLED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!LIVE_SUITE_ENABLED) {
  console.warn(
    "[rls] Skipping the live RLS suite: SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are not set. " +
      "Run `supabase start`, export those values plus SUPABASE_TEST_SERVICE_ROLE_KEY, then `npm run test:rls`.",
  );
}

type SeedModule = typeof import("../../scripts/seed-test-users");

type LiveFixtures = {
  ownerId: string;
  partnerId: string;
  strangerId: string;
  movieId: string;
  entryId: string;
  ratingId: string;
  entryPhotoId: string;
  watchlistId: string;
};

function userClient(key: string): SupabaseClient<Database> {
  return createClient<Database>(SUPABASE_URL, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

async function signIn(
  client: SupabaseClient<Database>,
  email: string,
  password: string,
): Promise<string> {
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(`Could not sign in as ${email}: ${error.message}`);
  }

  if (!data.user) {
    throw new Error(`Sign in as ${email} returned no user`);
  }

  return data.user.id;
}

describe.skipIf(!LIVE_SUITE_ENABLED)(
  LIVE_SUITE_ENABLED
    ? "RLS & DB constraints (live)"
    : "RLS & DB constraints (live) — SKIPPED: set SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY",
  () => {
    let seedModule: SeedModule;
    let service: SupabaseClient<Database>;
    let anon: SupabaseClient<Database>;
    let owner: SupabaseClient<Database>;
    let partner: SupabaseClient<Database>;
    let stranger: SupabaseClient<Database>;
    let fixtures: LiveFixtures;

    const createdEntryIds: string[] = [];
    const createdMovieIds: string[] = [];
    const createdStoragePaths: string[] = [];

    beforeAll(async () => {
      if (!SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error(
          "SUPABASE_TEST_SERVICE_ROLE_KEY is required to create auth users for the live RLS suite",
        );
      }

      seedModule = await import("../../scripts/seed-test-users");
      service = userClient(SUPABASE_SERVICE_ROLE_KEY);
      anon = userClient(SUPABASE_ANON_KEY);
      owner = userClient(SUPABASE_ANON_KEY);
      partner = userClient(SUPABASE_ANON_KEY);
      stranger = userClient(SUPABASE_ANON_KEY);

      const seeded = await seedModule.seedTestUsers(service);

      const ownerId = await signIn(
        owner,
        seeded.owner.email,
        seeded.owner.password,
      );
      const partnerId = await signIn(
        partner,
        seeded.partner.email,
        seeded.partner.password,
      );
      const strangerId = await signIn(
        stranger,
        seeded.stranger.email,
        seeded.stranger.password,
      );

      const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;

      const { data: movie, error: movieError } = await owner
        .from("movies")
        .insert({
          title: `RLS fixture ${suffix}`,
          year: 2026,
          genres: ["Drama"],
        })
        .select("id")
        .single();

      if (movieError || !movie) {
        throw new Error(
          `Could not create fixture movie: ${movieError?.message}`,
        );
      }
      createdMovieIds.push(movie.id);

      const { data: entry, error: entryError } = await owner
        .from("entries")
        .insert({
          movie_id: movie.id,
          watched_on: "2026-12-04",
          watched_where: "Home",
          created_by: ownerId,
        })
        .select("id")
        .single();

      if (entryError || !entry) {
        throw new Error(
          `Could not create fixture entry: ${entryError?.message}`,
        );
      }
      createdEntryIds.push(entry.id);

      const { data: rating, error: ratingError } = await owner
        .from("ratings")
        .insert({
          entry_id: entry.id,
          user_id: ownerId,
          score: 4,
          note: "fixture rating",
        })
        .select("id")
        .single();

      if (ratingError || !rating) {
        throw new Error(
          `Could not create fixture rating: ${ratingError?.message}`,
        );
      }

      const { data: photo, error: photoError } = await owner
        .from("entry_photos")
        .insert({
          entry_id: entry.id,
          storage_path: `fixtures/${suffix}.jpg`,
          caption: "fixture",
        })
        .select("id")
        .single();

      if (photoError || !photo) {
        throw new Error(
          `Could not create fixture entry_photo: ${photoError?.message}`,
        );
      }

      const { data: watchlistItem, error: watchlistError } = await owner
        .from("watchlist")
        .insert({
          movie_id: movie.id,
          added_by: ownerId,
          note: "fixture",
        })
        .select("id")
        .single();

      if (watchlistError || !watchlistItem) {
        throw new Error(
          `Could not create fixture watchlist row: ${watchlistError?.message}`,
        );
      }

      fixtures = {
        ownerId,
        partnerId,
        strangerId,
        movieId: movie.id,
        entryId: entry.id,
        ratingId: rating.id,
        entryPhotoId: photo.id,
        watchlistId: watchlistItem.id,
      };
    }, 60_000);

    afterAll(async () => {
      if (!service) {
        return;
      }

      if (createdStoragePaths.length > 0) {
        await service.storage.from("diary-media").remove(createdStoragePaths);
      }

      if (createdEntryIds.length > 0) {
        await service.from("entries").delete().in("id", createdEntryIds);
      }

      if (createdMovieIds.length > 0) {
        await service.from("movies").delete().in("id", createdMovieIds);
      }
    }, 60_000);

    async function createEntry(
      watchedOn: string,
      createdBy: string,
    ): Promise<string> {
      const { data, error } = await owner
        .from("entries")
        .insert({
          movie_id: fixtures.movieId,
          watched_on: watchedOn,
          watched_where: "Cinema",
          created_by: createdBy,
        })
        .select("id, watched_on")
        .single();

      if (error || !data) {
        throw new Error(`Could not create entry: ${error?.message}`);
      }

      createdEntryIds.push(data.id);
      return data.id;
    }

    function editArgs(entryId: string) {
      return {
        p_entry_id: entryId,
        p_watched_on: "2026-12-09",
        p_watched_where: "Edited location",
        p_occasion: null,
        p_shared_note: null,
        p_removed_photo_ids: [],
        p_photos: [],
      };
    }

    it("rolls back an edit and its photo removal when replacement insertion fails", async () => {
      const before = await owner
        .from("entries")
        .select("*")
        .eq("id", fixtures.entryId)
        .single();
      const result = await partner.rpc("update_diary_entry", {
        ...editArgs(fixtures.entryId),
        p_removed_photo_ids: [fixtures.entryPhotoId],
        p_photos: [{ caption: "Missing path" }],
      });

      expect(before.error).toBeNull();
      expect(result.error?.code).toBe("23502");
      const after = await owner
        .from("entries")
        .select("*")
        .eq("id", fixtures.entryId)
        .single();
      expect(after.error).toBeNull();
      expect(after.data).toEqual(before.data);
      const photo = await owner
        .from("entry_photos")
        .select("id")
        .eq("id", fixtures.entryPhotoId)
        .single();
      expect(photo.data?.id).toBe(fixtures.entryPhotoId);
    });

    it("serializes simultaneous edits competing for the fifth photo slot", async () => {
      const entryId = await createEntry("2026-12-04", fixtures.ownerId);
      const { error } = await owner
        .from("entry_photos")
        .insert(
          Array.from({ length: 4 }, (_, index) => ({
            entry_id: entryId,
            storage_path: `fixtures/initial-${index}.jpg`,
          })),
        );
      expect(error).toBeNull();

      const results = await Promise.all(
        [owner, partner].map((client, index) =>
          client.rpc("update_diary_entry", {
            ...editArgs(entryId),
            p_photos: [{ storage_path: `fixtures/entrant-${index}.jpg` }],
          }),
        ),
      );

      expect(results.filter((result) => result.error === null)).toHaveLength(1);
      expect(results.find((result) => result.error)?.error?.message).toMatch(
        /5 photos/,
      );
      const photos = await owner
        .from("entry_photos")
        .select("id")
        .eq("entry_id", entryId);
      expect(photos.error).toBeNull();
      expect(photos.data).toHaveLength(5);
    });

    it("does not return paths still used by a photo on the edited entry", async () => {
      const entryId = await createEntry("2026-12-04", fixtures.ownerId);
      const path = "fixtures/shared-on-entry.jpg";
      const photo = await owner
        .from("entry_photos")
        .insert({ entry_id: entryId, storage_path: path })
        .select("id")
        .single();
      expect(photo.error).toBeNull();

      const result = await partner.rpc("update_diary_entry", {
        ...editArgs(entryId),
        p_removed_photo_ids: [photo.data!.id, fixtures.entryPhotoId],
        p_photos: [{ storage_path: path, caption: "Updated" }],
      });

      expect(result.error).toBeNull();
      expect(result.data).toEqual([]);
      const photos = await owner
        .from("entry_photos")
        .select("storage_path, caption")
        .eq("entry_id", entryId);
      expect(photos.data).toEqual([{ storage_path: path, caption: "Updated" }]);
      const unrelated = await owner
        .from("entry_photos")
        .select("id")
        .eq("id", fixtures.entryPhotoId)
        .single();
      expect(unrelated.data?.id).toBe(fixtures.entryPhotoId);
    });

    it("denies the atomic edit RPC to anonymous and non-allowlisted callers", async () => {
      for (const client of [anon, stranger]) {
        const result = await client.rpc(
          "update_diary_entry",
          editArgs(fixtures.entryId),
        );
        expect(result.error?.code).toBe("42501");
      }
    });

    function createArgs() {
      return {
        p_movie_id: fixtures.movieId,
        p_watched_on: "2026-02-17",
        p_watched_where: "Cinema",
        p_occasion: null,
        p_shared_note: null,
        p_score: 0,
        p_rating_note: "Atomic creation fixture",
        p_photos: [],
      };
    }

    it("leaves no core rows when a create has an invalid rating or photo", async () => {
      const path = "fixtures/partial-create.jpg";
      const args = createArgs();
      for (const [input, code] of [
        [{ ...args, p_score: 5.5 }, "23514"],
        [{ ...args, p_score: 4.49 }, "23514"],
        [
          {
            ...args,
            p_photos: [{ storage_path: path }, { caption: "Missing path" }],
          },
          "23502",
        ],
        [
          {
            ...args,
            p_photos: Array.from({ length: 6 }, () => ({ storage_path: path })),
          },
          "23514",
        ],
      ] as const) {
        const result = await partner.rpc("create_diary_entry", {
          ...input,
          p_photos: [...input.p_photos],
        });
        expect(result.error?.code).toBe(code);
      }

      const entries = await owner
        .from("entries")
        .select("id")
        .eq("movie_id", fixtures.movieId)
        .eq("watched_on", args.p_watched_on);
      const ratings = await owner
        .from("ratings")
        .select("id")
        .eq("note", args.p_rating_note);
      const photos = await owner
        .from("entry_photos")
        .select("id")
        .eq("storage_path", path);
      for (const result of [entries, ratings, photos]) {
        expect(result.error).toBeNull();
        expect(result.data).toEqual([]);
      }
    });

    it("atomically links matching watchlist items and rolls back on mismatch, missing, or concurrent duplicate", async () => {
      const { data: otherMovie, error: otherMovieError } = await owner
        .from("movies")
        .insert({
          title: `Other movie ${randomUUID().slice(0, 8)}`,
          year: 2025,
          genres: ["Drama"],
        })
        .select("id")
        .single();
      expect(otherMovieError).toBeNull();
      createdMovieIds.push(otherMovie!.id);

      const { data: wlItem, error: wlError } = await owner
        .from("watchlist")
        .insert({
          movie_id: fixtures.movieId,
          added_by: fixtures.ownerId,
          note: "atomic watchlist fixture",
        })
        .select("id")
        .single();
      expect(wlError).toBeNull();

      const wrongMovieNote = `wrong-movie-${randomUUID().slice(0, 8)}`;
      const wrongMoviePhoto = `fixtures/wrong-movie-${randomUUID().slice(0, 8)}.jpg`;
      const mismatchRes = await owner.rpc("create_diary_entry_from_watchlist", {
        ...createArgs(),
        p_movie_id: otherMovie!.id,
        p_rating_note: wrongMovieNote,
        p_photos: [{ storage_path: wrongMoviePhoto }],
        p_watchlist_id: wlItem!.id,
      });
      expect(mismatchRes.error?.code).toBe("P0002");

      const missingRes = await owner.rpc("create_diary_entry_from_watchlist", {
        ...createArgs(),
        p_rating_note: wrongMovieNote,
        p_photos: [{ storage_path: wrongMoviePhoto }],
        p_watchlist_id: randomUUID(),
      });
      expect(missingRes.error?.code).toBe("P0002");

      for (const client of [anon, stranger]) {
        const denied = await client.rpc("create_diary_entry_from_watchlist", {
          ...createArgs(),
          p_watchlist_id: wlItem!.id,
        });
        expect(denied.error?.code).toBe("42501");
      }

      const concurrent = await Promise.all([
        owner.rpc("create_diary_entry_from_watchlist", {
          ...createArgs(),
          p_rating_note: `concurrent-owner-${wlItem!.id}`,
          p_photos: [{ storage_path: `fixtures/co-${wlItem!.id}.jpg` }],
          p_watchlist_id: wlItem!.id,
        }),
        partner.rpc("create_diary_entry_from_watchlist", {
          ...createArgs(),
          p_rating_note: `concurrent-partner-${wlItem!.id}`,
          p_photos: [{ storage_path: `fixtures/cp-${wlItem!.id}.jpg` }],
          p_watchlist_id: wlItem!.id,
        }),
      ]);

      const successes = concurrent.filter((res) => res.error === null);
      const failures = concurrent.filter((res) => res.error !== null);
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(failures[0]?.error?.code).toBe("P0002");

      const winningEntryId = successes[0]!.data!;
      createdEntryIds.push(winningEntryId);

      const alreadyLinked = await owner.rpc(
        "create_diary_entry_from_watchlist",
        {
          ...createArgs(),
          p_rating_note: wrongMovieNote,
          p_watchlist_id: wlItem!.id,
        },
      );
      expect(alreadyLinked.error?.code).toBe("P0002");

      const { data: linkedRow } = await owner
        .from("watchlist")
        .select("watched_entry_id")
        .eq("id", wlItem!.id)
        .single();
      expect(linkedRow?.watched_entry_id).toBe(winningEntryId);

      const leakedRatings = await owner
        .from("ratings")
        .select("id")
        .eq("note", wrongMovieNote);
      expect(leakedRatings.data).toEqual([]);

      const leakedPhotos = await owner
        .from("entry_photos")
        .select("id")
        .eq("storage_path", wrongMoviePhoto);
      expect(leakedPhotos.data).toEqual([]);
    });

    it("creates an entry, own zero score, and photos together and permits a rewatch", async () => {
      const args = createArgs();
      const path = "fixtures/atomic-create.jpg";
      const first = await partner.rpc("create_diary_entry", {
        ...args,
        p_photos: [{ storage_path: path }],
      });
      const rewatch = await partner.rpc("create_diary_entry", {
        ...args,
        p_score: null,
        p_rating_note: null,
      });
      expect(first.error).toBeNull();
      expect(rewatch.error).toBeNull();
      expect(first.data).toBeTruthy();
      expect(rewatch.data).toBeTruthy();
      expect(first.data).not.toBe(rewatch.data);
      createdEntryIds.push(first.data!, rewatch.data!);

      const entries = await owner
        .from("entries")
        .select("created_by")
        .in("id", [first.data!, rewatch.data!]);
      expect(entries.data).toEqual(
        Array.from({ length: 2 }, () => ({
          created_by: fixtures.partnerId,
        })),
      );
      const ratings = await partner
        .from("ratings")
        .select("entry_id, user_id, score, note")
        .in("entry_id", [first.data!, rewatch.data!]);
      expect(ratings.data).toEqual([
        {
          entry_id: first.data,
          user_id: fixtures.partnerId,
          score: 0,
          note: args.p_rating_note,
        },
      ]);
      const photos = await owner
        .from("entry_photos")
        .select("entry_id, storage_path")
        .in("entry_id", [first.data!, rewatch.data!]);
      expect(photos.data).toEqual([
        { entry_id: first.data, storage_path: path },
      ]);
    });

    it("denies the atomic create RPC to anonymous and non-allowlisted callers", async () => {
      for (const client of [anon, stranger]) {
        const result = await client.rpc("create_diary_entry", createArgs());
        expect(result.error?.code).toBe("42501");
      }
    });

    function expectDeniedMutation(
      data: unknown[] | null,
      error: { code?: string } | null,
      context: string,
    ) {
      if (error !== null) {
        expect(error.code, context).toBe("42501");
        return;
      }

      expect(data, context).toEqual([]);
    }

    async function assertDeniedCrudOnAllTables(
      label: string,
      client: SupabaseClient<Database>,
    ) {
      const untyped = client as unknown as SupabaseClient;
      const suffix = randomUUID().slice(0, 8);

      for (const table of PUBLIC_TABLES) {
        const { data, error } = await client.from(table).select("*");
        expect(error, `${label} select ${table}`).toBeNull();
        expect(data, `${label} select ${table}`).toEqual([]);
      }

      const insertPayloads: Record<string, Record<string, unknown>> = {
        allowed_users: {
          email: `${label}-${suffix}@moviediary.test`,
          role: "partner",
        },
        profiles: { id: randomUUID(), display_name: label },
        movies: { title: `${label} movie ${suffix}` },
        entries: {
          movie_id: fixtures.movieId,
          watched_on: "2026-12-04",
          created_by: fixtures.ownerId,
        },
        ratings: {
          entry_id: fixtures.entryId,
          user_id: fixtures.ownerId,
          score: 5,
        },
        entry_photos: {
          entry_id: fixtures.entryId,
          storage_path: `${label}-${suffix}.jpg`,
        },
        watchlist: {
          movie_id: fixtures.movieId,
          added_by: fixtures.ownerId,
        },
      };

      const updateValues: Record<string, Record<string, unknown>> = {
        allowed_users: { role: "partner" },
        profiles: { display_name: "hacked" },
        movies: { title: "hacked" },
        entries: { watched_where: "hacked" },
        ratings: { note: "hacked" },
        entry_photos: { caption: "hacked" },
        watchlist: { note: "hacked" },
      };

      const rowKeys: Record<string, { column: string; value: string }> = {
        allowed_users: {
          column: "email",
          value: seedModule.TEST_USERS.owner.email,
        },
        profiles: { column: "id", value: fixtures.ownerId },
        movies: { column: "id", value: fixtures.movieId },
        entries: { column: "id", value: fixtures.entryId },
        ratings: { column: "id", value: fixtures.ratingId },
        entry_photos: { column: "id", value: fixtures.entryPhotoId },
        watchlist: { column: "id", value: fixtures.watchlistId },
      };

      for (const table of PUBLIC_TABLES) {
        const { error } = await untyped
          .from(table)
          .insert(insertPayloads[table]);
        expect(error?.code, `${label} insert ${table}`).toBe("42501");
      }

      for (const table of PUBLIC_TABLES) {
        const key = rowKeys[table];
        const { data, error } = await untyped
          .from(table)
          .update(updateValues[table])
          .eq(key.column, key.value)
          .select();
        expectDeniedMutation(data, error, `${label} update ${table}`);
      }

      for (const table of PUBLIC_TABLES) {
        const key = rowKeys[table];
        const { data, error } = await untyped
          .from(table)
          .delete()
          .eq(key.column, key.value)
          .select();
        expectDeniedMutation(data, error, `${label} delete ${table}`);
      }
    }

    it("gives anonymous clients zero rows and denied writes on every table", async () => {
      await assertDeniedCrudOnAllTables("anonymous", anon);
    }, 60_000);

    it("gives the unauthorized third user zero rows and denied writes on every table", async () => {
      await assertDeniedCrudOnAllTables("stranger", stranger);
    }, 60_000);

    it("lets an allowed user read and write their own rating", async () => {
      const entryId = await createEntry("2024-02-29", fixtures.ownerId);

      const { data: inserted, error } = await owner
        .from("ratings")
        .insert({
          entry_id: entryId,
          user_id: fixtures.ownerId,
          score: 4.5,
          note: "own rating",
        })
        .select("id, score, note")
        .single();

      expect(error).toBeNull();
      expect(inserted?.score).toBe(4.5);
      expect(inserted?.note).toBe("own rating");

      const { data: updated, error: updateError } = await owner
        .from("ratings")
        .update({ score: 5, note: "updated" })
        .eq("id", inserted!.id)
        .select("score, note")
        .single();

      expect(updateError).toBeNull();
      expect(updated?.score).toBe(5);
      expect(updated?.note).toBe("updated");
    }, 60_000);

    it("stores and returns watched_on as YYYY-MM-DD without timezone shift", async () => {
      for (const watchedOn of ["2024-02-29", "2026-01-01", "2026-12-31"]) {
        const entryId = await createEntry(watchedOn, fixtures.ownerId);

        const { data, error } = await owner
          .from("entries")
          .select("watched_on")
          .eq("id", entryId)
          .single();

        expect(error).toBeNull();
        expect(data?.watched_on).toBe(watchedOn);
      }
    }, 60_000);

    it("prevents an allowed user from updating or deleting the partner rating", async () => {
      const entryId = await createEntry("2026-11-20", fixtures.partnerId);

      const { data: partnerRating, error: insertError } = await partner
        .from("ratings")
        .insert({
          entry_id: entryId,
          user_id: fixtures.partnerId,
          score: 3.5,
          note: "partner rating",
        })
        .select("id")
        .single();

      expect(insertError).toBeNull();

      const { data: updated, error: updateError } = await owner
        .from("ratings")
        .update({ score: 1 })
        .eq("id", partnerRating!.id)
        .select("id, score");

      expect(updateError).toBeNull();
      expect(updated).toEqual([]);

      const { data: deleted, error: deleteError } = await owner
        .from("ratings")
        .delete()
        .eq("id", partnerRating!.id)
        .select("id");

      expect(deleteError).toBeNull();
      expect(deleted).toEqual([]);

      const { data: unchanged, error: readError } = await owner
        .from("ratings")
        .select("score, note")
        .eq("id", partnerRating!.id)
        .single();

      expect(readError).toBeNull();
      expect(unchanged?.score).toBe(3.5);
      expect(unchanged?.note).toBe("partner rating");

      const { error: impersonationError } = await owner.from("ratings").insert({
        entry_id: entryId,
        user_id: fixtures.partnerId,
        score: 3,
      });

      expect(impersonationError?.code).toBe("42501");
    }, 60_000);

    it("allows updating own profile while preventing updates to the partner profile", async () => {
      const { data: partnerBefore, error: readBeforeError } = await partner
        .from("profiles")
        .select("display_name")
        .eq("id", fixtures.partnerId)
        .single();

      expect(readBeforeError).toBeNull();
      const originalPartnerName = partnerBefore?.display_name ?? "Partner";

      const { data: crossUpdate, error: crossUpdateError } = await owner
        .from("profiles")
        .update({ display_name: "Tampered" })
        .eq("id", fixtures.partnerId)
        .select("id, display_name");

      expect(crossUpdateError).toBeNull();
      expect(crossUpdate).toEqual([]);

      const { data: partnerAfter, error: readAfterError } = await owner
        .from("profiles")
        .select("display_name")
        .eq("id", fixtures.partnerId)
        .single();

      expect(readAfterError).toBeNull();
      expect(partnerAfter?.display_name).toBe(originalPartnerName);

      const { data: ownerBefore, error: ownerReadError } = await owner
        .from("profiles")
        .select("display_name")
        .eq("id", fixtures.ownerId)
        .single();

      expect(ownerReadError).toBeNull();
      const originalOwnerName = ownerBefore?.display_name ?? "Owner";

      const { data: selfUpdated, error: selfUpdateError } = await owner
        .from("profiles")
        .update({ display_name: "Owner Updated" })
        .eq("id", fixtures.ownerId)
        .select("display_name")
        .single();

      expect(selfUpdateError).toBeNull();
      expect(selfUpdated?.display_name).toBe("Owner Updated");

      const { error: restoreError } = await owner
        .from("profiles")
        .update({ display_name: originalOwnerName })
        .eq("id", fixtures.ownerId);

      expect(restoreError).toBeNull();
    }, 60_000);

    it("accepts 0, 0.5, 4.5 and 5 while rejecting -0.5, 3.3 and 5.5", async () => {
      for (const score of [0, 0.5, 4.5, 5]) {
        const entryId = await createEntry("2026-12-04", fixtures.ownerId);

        const { data, error } = await owner
          .from("ratings")
          .insert({
            entry_id: entryId,
            user_id: fixtures.ownerId,
            score,
          })
          .select("score")
          .single();

        expect(error, `score ${score} should be accepted`).toBeNull();
        expect(data?.score).toBe(score);
      }

      for (const score of [-0.5, 3.3, 5.5]) {
        const entryId = await createEntry("2026-12-04", fixtures.ownerId);

        const { error } = await owner.from("ratings").insert({
          entry_id: entryId,
          user_id: fixtures.ownerId,
          score,
        });

        expect(error?.code, `score ${score} should be rejected`).toBe("23514");
      }
    }, 60_000);

    it("keeps the diary-media bucket private and requires a signed URL", async () => {
      const { data: bucket, error: bucketError } =
        await service.storage.getBucket("diary-media");

      expect(bucketError).toBeNull();
      expect(bucket?.public).toBe(false);

      const path = `rls/${fixtures.ownerId}-${randomUUID()}.txt`;
      const contents = "movie-diary-rls-storage-check";
      createdStoragePaths.push(path);

      const { error: uploadError } = await owner.storage
        .from("diary-media")
        .upload(path, new Blob([contents], { type: "text/plain" }), {
          contentType: "text/plain",
        });

      expect(uploadError).toBeNull();

      const { data: publicUrlData } = owner.storage
        .from("diary-media")
        .getPublicUrl(path);
      const publicResponse = await fetch(publicUrlData.publicUrl);
      expect(publicResponse.ok).toBe(false);

      for (const [label, client] of [
        ["anonymous", anon],
        ["stranger", stranger],
      ] as const) {
        const { data, error } = await client.storage
          .from("diary-media")
          .createSignedUrl(path, 60);

        expect(error, `${label} signed URL must be denied`).not.toBeNull();
        expect(
          data?.signedUrl,
          `${label} signed URL must be denied`,
        ).toBeUndefined();
      }

      const { data: signed, error: signError } = await owner.storage
        .from("diary-media")
        .createSignedUrl(path, 60);

      expect(signError).toBeNull();
      expect(signed?.signedUrl).toBeTruthy();

      const response = await fetch(signed!.signedUrl);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(contents);

      const { error: strangerUploadError } = await stranger.storage
        .from("diary-media")
        .upload(`rls/stranger-${randomUUID()}.txt`, "nope", {
          contentType: "text/plain",
        });

      expect(strangerUploadError).not.toBeNull();
    }, 60_000);
  },
);
