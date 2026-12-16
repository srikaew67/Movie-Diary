// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockUpsertCachedMovie = vi.fn();
const mockGetTmdbMovieDetails = vi.fn();
const mockRevalidatePath = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/movies", () => ({
  upsertCachedMovie: (...args: unknown[]) => mockUpsertCachedMovie(...args),
}));

vi.mock("@/lib/tmdb", () => ({
  getTmdbMovieDetails: (...args: unknown[]) => mockGetTmdbMovieDetails(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

import {
  createEntryAction,
  deleteEntryAction,
  updateEntryAction,
  upsertMyRatingAction,
} from "@/app/(app)/entries/actions";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";
const MOVIE_ID = "44444444-4444-4444-8444-444444444444";
const WATCHLIST_ID = "77777777-7777-4777-8777-777777777777";

describe("entry server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TMDB_API_KEY;
  });

  it("createEntryAction rejects unauthenticated requests", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    });

    const result = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
    });

    expect(result.error).toMatch(/signed in/i);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("createEntryAction rejects invalid watched_on date or rating note without score", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
    });

    const badDate = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-02-30",
    });
    expect(badDate.error).toBeTruthy();

    const noteWithoutScore = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      score: null,
      rating_note: "Great movie",
    });
    expect(noteWithoutScore.error).toMatch(/score/i);
  });

  it("createEntryAction caches TMDB movie, inserts entry + rating, and redirects", async () => {
    mockUpsertCachedMovie.mockResolvedValue(MOVIE_ID);

    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));
    const ratingInsert = vi.fn().mockResolvedValue({ error: null });

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert };
      if (table === "ratings") return { insert: ratingInsert };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    await expect(
      createEntryAction({
        tmdbMovie: {
          tmdbId: 550,
          title: "Fight Club",
          originalTitle: "Fight Club",
          year: 1999,
          genres: ["Drama"],
          runtimeMin: 139,
          overview: "Insomniac.",
          posterPath: "/poster.jpg",
        },
        watched_on: "2026-12-04",
        watched_where: "  Living room  ",
        occasion: "Friday night",
        shared_note: "Great popcorn",
        blind_rating: true,
        score: 4.5,
        rating_note: "  Loved the soundtrack ",
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/entries/${ENTRY_ID}`);

    expect(mockUpsertCachedMovie).toHaveBeenCalledTimes(1);
    expect(entryInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        movie_id: MOVIE_ID,
        watched_on: "2026-12-04",
        watched_where: "Living room",
        occasion: "Friday night",
        shared_note: "Great popcorn",
        blind_rating: true,
        created_by: USER_ID,
        updated_at: expect.any(String),
      }),
    );
    expect(ratingInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        entry_id: ENTRY_ID,
        user_id: USER_ID,
        score: 4.5,
        note: "Loved the soundtrack",
        updated_at: expect.any(String),
      }),
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/entries/${ENTRY_ID}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/stats");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/recap", "layout");
  });

  it("createEntryAction links watchlist item when movie_id and watchlist_id are provided", async () => {
    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));

    const watchlistEq = vi.fn().mockResolvedValue({ error: null });
    const watchlistUpdate = vi.fn(() => ({ eq: watchlistEq }));

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert };
      if (table === "watchlist") return { update: watchlistUpdate };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    await expect(
      createEntryAction({
        movie_id: MOVIE_ID,
        watchlist_id: WATCHLIST_ID,
        watched_on: "2026-12-04",
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/entries/${ENTRY_ID}`);

    expect(watchlistUpdate).toHaveBeenCalledWith({
      watched_entry_id: ENTRY_ID,
    });
    expect(watchlistEq).toHaveBeenCalledWith("id", WATCHLIST_ID);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");
  });

  it("createEntryAction surfaces error cleanly when watchlist linking fails", async () => {
    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));

    const watchlistEq = vi.fn().mockResolvedValue({
      error: { message: "watchlist update failed" },
    });
    const watchlistUpdate = vi.fn(() => ({ eq: watchlistEq }));

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert };
      if (table === "watchlist") return { update: watchlistUpdate };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    const result = await createEntryAction({
      movie_id: MOVIE_ID,
      watchlist_id: WATCHLIST_ID,
      watched_on: "2026-12-04",
    });

    expect(result).toEqual({
      error: "Entry saved, but failed to link the watchlist item: watchlist update failed",
      entryId: ENTRY_ID,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/entries/${ENTRY_ID}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/stats");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/recap", "layout");
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("createEntryAction rolls back inserted entry when rating insert fails and preserves storage objects", async () => {
    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));
    const entryDeleteEq = vi.fn().mockResolvedValue({ error: null });
    const entryDelete = vi.fn(() => ({ eq: entryDeleteEq }));
    const ratingInsert = vi.fn().mockResolvedValue({
      error: { message: "rating insert failed" },
    });
    const photoInsert = vi.fn();
    const storageRemove = vi.fn();

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert, delete: entryDelete };
      if (table === "ratings") return { insert: ratingInsert };
      if (table === "entry_photos") return { insert: photoInsert };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
      storage: {
        from: vi.fn(() => ({ remove: storageRemove })),
      },
    });

    const result = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      score: 4.5,
      photos: [{ storage_path: `${USER_ID}/entries/preuploaded.jpg` }],
    });

    expect(result).toEqual({
      error: expect.stringMatching(/rating insert failed/i),
    });
    expect(result.entryId).toBeUndefined();
    expect(entryDeleteEq).toHaveBeenCalledWith("id", ENTRY_ID);
    expect(photoInsert).not.toHaveBeenCalled();
    expect(storageRemove).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("createEntryAction rolls back inserted entry when entry_photos insert fails and preserves storage objects", async () => {
    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));
    const entryDeleteEq = vi.fn().mockResolvedValue({ error: null });
    const entryDelete = vi.fn(() => ({ eq: entryDeleteEq }));
    const ratingInsert = vi.fn().mockResolvedValue({ error: null });
    const photoInsert = vi.fn().mockResolvedValue({
      error: { message: "photo insert failed" },
    });
    const storageRemove = vi.fn();

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert, delete: entryDelete };
      if (table === "ratings") return { insert: ratingInsert };
      if (table === "entry_photos") return { insert: photoInsert };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
      storage: {
        from: vi.fn(() => ({ remove: storageRemove })),
      },
    });

    const result = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      score: 4.5,
      photos: [{ storage_path: `${USER_ID}/entries/preuploaded.jpg` }],
    });

    expect(result).toEqual({
      error: expect.stringMatching(/photo insert failed/i),
    });
    expect(result.entryId).toBeUndefined();
    expect(entryDeleteEq).toHaveBeenCalledWith("id", ENTRY_ID);
    expect(storageRemove).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("deleteEntryAction deletes entry, revalidates, and redirects to /", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ delete: del }));

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    await expect(deleteEntryAction(ENTRY_ID)).rejects.toThrow("NEXT_REDIRECT:/");

    expect(from).toHaveBeenCalledWith("entries");
    expect(eq).toHaveBeenCalledWith("id", ENTRY_ID);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/entries/${ENTRY_ID}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/stats");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/recap", "layout");
  });

  it("upsertMyRatingAction validates score and upserts only for user.id", async () => {
    const invalid = await upsertMyRatingAction({
      entryId: ENTRY_ID,
      score: 3.3,
      note: "bad step",
    });
    expect(invalid.error).toMatch(/0\.5/);
    expect(mockCreateClient).not.toHaveBeenCalled();

    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upsert }));

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    const result = await upsertMyRatingAction({
      entryId: ENTRY_ID,
      score: 4.5,
      note: "  Still holds up! ",
    });

    expect(result).toEqual({ error: null, entryId: ENTRY_ID });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        entry_id: ENTRY_ID,
        user_id: USER_ID,
        score: 4.5,
        note: "Still holds up!",
        updated_at: expect.any(String),
      }),
      { onConflict: "entry_id,user_id" },
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/entries/${ENTRY_ID}`);
  });

  it("createEntryAction rejects unsafe photo storage paths or >5 photos", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
    });

    const traversal = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      photos: [{ storage_path: "../secret.jpg", caption: null }],
    });
    expect(traversal.error).toMatch(/storage path/i);

    const tooMany = await createEntryAction({
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      photos: Array.from({ length: 6 }, (_, i) => ({
        storage_path: `${USER_ID}/entries/photo-${i}.jpg`,
      })),
    });
    expect(tooMany.error).toBeTruthy();
  });

  it("createEntryAction inserts validated entry_photos rows when photos are provided", async () => {
    const entrySingle = vi.fn().mockResolvedValue({
      data: { id: ENTRY_ID },
      error: null,
    });
    const entrySelect = vi.fn(() => ({ single: entrySingle }));
    const entryInsert = vi.fn(() => ({ select: entrySelect }));
    const photoInsert = vi.fn().mockResolvedValue({ error: null });

    const from = vi.fn((table: string) => {
      if (table === "entries") return { insert: entryInsert };
      if (table === "entry_photos") return { insert: photoInsert };
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    await expect(
      createEntryAction({
        movie_id: MOVIE_ID,
        watched_on: "2026-12-04",
        photos: [
          {
            storage_path: `${USER_ID}/entries/ticket.jpg`,
            caption: "  Front row tickets ",
          },
        ],
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/entries/${ENTRY_ID}`);

    expect(photoInsert).toHaveBeenCalledWith([
      {
        entry_id: ENTRY_ID,
        storage_path: `${USER_ID}/entries/ticket.jpg`,
        caption: "Front row tickets",
      },
    ]);
  });

  it("updates metadata and photos through one RPC before cleaning up storage", async () => {
    const removedPath = `${USER_ID}/entries/old.jpg`;
    const photoId = "88888888-8888-4888-8888-888888888881";
    const pending = Promise.withResolvers<{ data: string[]; error: null }>();
    const rpc = vi.fn(() => pending.promise);
    const storageRemove = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => {
      throw new Error("Unexpected direct table write");
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
      rpc,
      from,
      storage: { from: vi.fn(() => ({ remove: storageRemove })) },
    });

    const update = updateEntryAction({
      entryId: ENTRY_ID,
      watched_on: "2026-12-05",
      watched_where: " Cinema ",
      occasion: "Anniversary",
      shared_note: "Memorable",
      blind_rating: true,
      removed_photo_ids: [photoId],
      photos: [
        { storage_path: `${USER_ID}/entries/new.jpg`, caption: " New " },
      ],
    });
    const redirected = expect(update).rejects.toThrow(
      `NEXT_REDIRECT:/entries/${ENTRY_ID}`,
    );
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(storageRemove).not.toHaveBeenCalled();

    pending.resolve({ data: [removedPath], error: null });
    await redirected;
    expect(rpc).toHaveBeenCalledWith("update_diary_entry", {
      p_entry_id: ENTRY_ID,
      p_watched_on: "2026-12-05",
      p_watched_where: "Cinema",
      p_occasion: "Anniversary",
      p_shared_note: "Memorable",
      p_blind_rating: true,
      p_removed_photo_ids: [photoId],
      p_photos: [
        { storage_path: `${USER_ID}/entries/new.jpg`, caption: "New" },
      ],
    });
    expect(from).not.toHaveBeenCalled();
    expect(storageRemove).toHaveBeenCalledWith([removedPath]);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/entries/${ENTRY_ID}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith(
      `/entries/${ENTRY_ID}/edit`,
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/stats");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/recap", "layout");
  });

  it("leaves Storage untouched when the edit transaction fails", async () => {
    const storageRemove = vi.fn();
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "You can attach up to 5 photos per entry." },
    });
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
      rpc,
      storage: { from: vi.fn(() => ({ remove: storageRemove })) },
    });

    await expect(
      updateEntryAction({ entryId: ENTRY_ID, watched_on: "2026-12-05" }),
    ).resolves.toEqual({ error: "You can attach up to 5 photos per entry." });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(storageRemove).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects to the committed edit even if post-commit cleanup throws", async () => {
    const storageRemove = vi
      .fn()
      .mockRejectedValue(new Error("Storage offline"));
    const photoPath = `${USER_ID}/entries/old.jpg`;
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
      rpc: vi.fn().mockResolvedValue({ data: [photoPath], error: null }),
      storage: { from: vi.fn(() => ({ remove: storageRemove })) },
    });

    await expect(
      updateEntryAction({ entryId: ENTRY_ID, watched_on: "2026-12-05" }),
    ).rejects.toThrow(`NEXT_REDIRECT:/entries/${ENTRY_ID}`);
    expect(storageRemove).toHaveBeenCalledWith([photoPath]);
  });

  it("deleteEntryAction cleans up attached photo files from diary-media storage", async () => {
    const storageRemove = vi.fn().mockResolvedValue({ error: null });
    const entryDeleteEq = vi.fn().mockResolvedValue({ error: null });

    const from = vi.fn((table: string) => {
      if (table === "entry_photos") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn().mockResolvedValue({
              data: [
                { storage_path: `${USER_ID}/entries/a.jpg` },
                { storage_path: `${USER_ID}/entries/b.png` },
              ],
              error: null,
            }),
          })),
        };
      }
      if (table === "entries") {
        return { delete: vi.fn(() => ({ eq: entryDeleteEq })) };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
      storage: {
        from: vi.fn(() => ({ remove: storageRemove })),
      },
    });

    await expect(deleteEntryAction(ENTRY_ID)).rejects.toThrow("NEXT_REDIRECT:/");

    expect(storageRemove).toHaveBeenCalledWith([
      `${USER_ID}/entries/a.jpg`,
      `${USER_ID}/entries/b.png`,
    ]);
  });
});
