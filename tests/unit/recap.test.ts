import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { OnThisDayBanner } from "@/components/on-this-day-banner";
import type { DiaryEntry, DiaryRatingView } from "@/lib/entries";
import {
  computeRecapHighlights,
  getEntriesForYear,
  getOnThisDayEntries,
  getYearlyRecap,
  selectOnThisDayEntries,
  type OnThisDayEntry,
} from "@/lib/recap";
import { computeStats } from "@/lib/stats";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

interface MakeEntryOptions {
  id?: string;
  title?: string;
  year?: number | null;
  watched_on?: string;
  created_at?: string;
  runtime_min?: number | null;
  genres?: string[];
  poster_path?: string | null;
  poster_storage_path?: string | null;
  posterSignedUrl?: string | null;
  ownerScore?: number | null;
  partnerScore?: number | null;
  partnerHidden?: boolean;
  ownerHidden?: boolean;
}

function makeRating(
  entryId: string,
  userId: string,
  score: number | null,
  isHidden = false,
  rawScoreLeak?: number,
): DiaryRatingView {
  return {
    id: `rating-${entryId}-${userId}`,
    entry_id: entryId,
    user_id: userId,
    score: isHidden ? (rawScoreLeak ?? null) : score,
    note: null,
    updated_at: "2026-12-04T20:00:00Z",
    profile: {
      id: userId,
      display_name: userId === OWNER_ID ? "Alex" : "Sam",
      avatar_url: null,
      accent_color: userId === OWNER_ID ? "#a84b2f" : "#4A7C7C",
    },
    isHidden,
  };
}

function makeDiaryEntry(options: MakeEntryOptions = {}): DiaryEntry {
  const id = options.id ?? "entry-1";
  const ratings: DiaryRatingView[] = [];

  if (options.ownerScore !== undefined && options.ownerScore !== null) {
    ratings.push(makeRating(id, OWNER_ID, options.ownerScore, options.ownerHidden));
  } else if (options.ownerHidden) {
    ratings.push(makeRating(id, OWNER_ID, null, true, 8.5));
  }

  if (options.partnerScore !== undefined && options.partnerScore !== null) {
    ratings.push(
      makeRating(
        id,
        PARTNER_ID,
        options.partnerScore,
        options.partnerHidden,
        options.partnerHidden ? options.partnerScore : undefined,
      ),
    );
  } else if (options.partnerHidden) {
    ratings.push(makeRating(id, PARTNER_ID, null, true, 9.5));
  }

  const visibleScores = ratings
    .filter((rating) => !rating.isHidden && rating.score !== null)
    .map((rating) => rating.score as number);

  const averageScore =
    visibleScores.length > 0
      ? Math.round(
          (visibleScores.reduce((sum, score) => sum + score, 0) /
            visibleScores.length) *
            100,
        ) / 100
      : null;

  return {
    id,
    movie_id: `movie-${id}`,
    watched_on: options.watched_on ?? "2026-12-04",
    watched_where: "Living room",
    occasion: null,
    shared_note: null,
    blind_rating: Boolean(options.partnerHidden || options.ownerHidden),
    created_by: OWNER_ID,
    created_at: options.created_at ?? "2026-12-04T19:00:00Z",
    updated_at: "2026-12-04T19:00:00Z",
    movie: {
      id: `movie-${id}`,
      tmdb_id: 550,
      title: options.title ?? `Film ${id}`,
      original_title: null,
      year: options.year === undefined ? 2024 : options.year,
      runtime_min:
        options.runtime_min === undefined ? 120 : options.runtime_min,
      genres: options.genres ?? ["Drama"],
      overview: null,
      poster_path: options.poster_path ?? null,
      poster_storage_path: options.poster_storage_path ?? null,
      created_at: "2026-12-01T00:00:00Z",
    },
    myRating: ratings.find((rating) => rating.user_id === OWNER_ID) ?? null,
    partnerRating:
      ratings.find((rating) => rating.user_id === PARTNER_ID) ?? null,
    ratings,
    averageScore,
    scoreDifference: null,
    posterSignedUrl: options.posterSignedUrl ?? null,
  };
}

function makeRawRow(options: {
  id: string;
  title: string;
  watched_on: string;
  created_at?: string;
  year?: number | null;
  runtime_min?: number | null;
  genres?: string[];
  poster_path?: string | null;
  poster_storage_path?: string | null;
  blind_rating?: boolean;
  ownerScore?: number;
  partnerScore?: number;
}) {
  const ratings = [];
  if (options.ownerScore !== undefined) {
    ratings.push({
      id: `r-owner-${options.id}`,
      entry_id: options.id,
      user_id: OWNER_ID,
      score: options.ownerScore,
      note: "My note",
      updated_at: "2026-12-04T20:00:00Z",
      profile: {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: null,
        accent_color: "#a84b2f",
      },
    });
  }
  if (options.partnerScore !== undefined) {
    ratings.push({
      id: `r-partner-${options.id}`,
      entry_id: options.id,
      user_id: PARTNER_ID,
      score: options.partnerScore,
      note: "Partner secret note",
      updated_at: "2026-12-04T20:05:00Z",
      profile: {
        id: PARTNER_ID,
        display_name: "Sam",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    });
  }

  return {
    id: options.id,
    movie_id: `movie-${options.id}`,
    watched_on: options.watched_on,
    watched_where: "Couch",
    occasion: null,
    shared_note: null,
    blind_rating: Boolean(options.blind_rating),
    created_by: OWNER_ID,
    created_at: options.created_at ?? `${options.watched_on}T20:00:00Z`,
    updated_at: `${options.watched_on}T20:00:00Z`,
    movie: {
      id: `movie-${options.id}`,
      tmdb_id: 550,
      title: options.title,
      original_title: null,
      year: options.year ?? 2020,
      runtime_min: options.runtime_min ?? 120,
      genres: options.genres ?? ["Drama"],
      overview: null,
      poster_path: options.poster_path ?? null,
      poster_storage_path: options.poster_storage_path ?? null,
      created_at: "2024-01-01T00:00:00Z",
    },
    ratings,
  };
}

describe("selectOnThisDayEntries", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("matches prior years on the same MM-DD, excludes same-year and other-day entries, and sorts most recent first", () => {
    const entries = [
      makeDiaryEntry({
        id: "same-year",
        title: "Same Year Film",
        watched_on: "2026-12-04",
      }),
      makeDiaryEntry({
        id: "two-years-ago",
        title: "Two Years Ago Film",
        watched_on: "2024-12-04",
      }),
      makeDiaryEntry({
        id: "one-year-ago",
        title: "One Year Ago Film",
        watched_on: "2025-12-04",
      }),
      makeDiaryEntry({
        id: "other-day",
        title: "Wrong Day Film",
        watched_on: "2025-12-05",
      }),
      makeDiaryEntry({
        id: "future-year",
        title: "Future Year Film",
        watched_on: "2027-12-04",
      }),
    ];

    const result = selectOnThisDayEntries(entries, "2026-12-04");

    expect(result.map((item) => item.entry.id)).toEqual([
      "one-year-ago",
      "two-years-ago",
    ]);
    expect(result.map((item) => item.yearsAgo)).toEqual([1, 2]);
  });

  it("supports MM-DD input using the current year from getTodayDateString and remains timezone-safe on year boundaries", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 0, 15, 0));

    const entries = [
      makeDiaryEntry({
        id: "jan-1-2025",
        title: "New Year Watch",
        watched_on: "2025-01-01",
      }),
      makeDiaryEntry({
        id: "dec-31-2024",
        title: "New Years Eve Watch",
        watched_on: "2024-12-31",
      }),
      makeDiaryEntry({
        id: "jan-1-2026",
        title: "Today Watch",
        watched_on: "2026-01-01",
      }),
    ];

    const result = selectOnThisDayEntries(entries, "01-01");
    expect(result).toHaveLength(1);
    expect(result[0]?.entry.id).toBe("jan-1-2025");
    expect(result[0]?.yearsAgo).toBe(1);
  });

  it("returns empty array for invalid reference dates", () => {
    const entries = [makeDiaryEntry({ watched_on: "2024-02-30" })];
    expect(selectOnThisDayEntries(entries, "2026-02-30")).toEqual([]);
    expect(selectOnThisDayEntries(entries, "invalid-date")).toEqual([]);
  });
});

describe("getOnThisDayEntries", () => {
  it("returns empty array when unauthenticated", async () => {
    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    };

    const result = await getOnThisDayEntries("2026-12-04", mockClient as never);
    expect(result).toEqual([]);
  });

  it("redacts blind partner ratings and signs manual poster_storage_path", async () => {
    const rawRows = [
      makeRawRow({
        id: "on-this-day-blind",
        title: "Secret Memory",
        watched_on: "2024-12-04",
        blind_rating: true,
        partnerScore: 9.5,
        poster_path: null,
        poster_storage_path: "posters/secret-memory.jpg",
      }),
      makeRawRow({
        id: "other-date",
        title: "Other Day",
        watched_on: "2024-11-10",
        poster_storage_path: "posters/unused.jpg",
      }),
    ];

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: rawRows, error: null }),
      );

    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: "posters/secret-memory.jpg",
          signedUrl: "https://signed.example.com/posters/secret-memory.jpg",
          error: null,
        },
      ],
      error: null,
    });

    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => entriesChain),
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    };

    const result = await getOnThisDayEntries("2026-12-04", mockClient as never);

    expect(result).toHaveLength(1);
    expect(result[0]?.yearsAgo).toBe(2);
    expect(result[0]?.entry.partnerRating?.isHidden).toBe(true);
    expect(result[0]?.entry.partnerRating?.score).toBeNull();
    expect(result[0]?.entry.partnerRating?.note).toBeNull();
    expect(result[0]?.entry.posterSignedUrl).toBe(
      "https://signed.example.com/posters/secret-memory.jpg",
    );
    expect(createSignedUrls).toHaveBeenCalledWith(
      ["posters/secret-memory.jpg"],
      expect.any(Number),
    );
  });
});

describe("getEntriesForYear", () => {
  it("queries YYYY-01-01 to YYYY-12-31 boundaries and excludes adjacent years", async () => {
    const rawRows = [
      makeRawRow({
        id: "jan-1",
        title: "Year Opener",
        watched_on: "2026-01-01",
      }),
      makeRawRow({
        id: "dec-31",
        title: "Year Closer",
        watched_on: "2026-12-31",
      }),
      makeRawRow({
        id: "prev-year-dec-31",
        title: "Prev Year Leak",
        watched_on: "2025-12-31",
      }),
      makeRawRow({
        id: "next-year-jan-1",
        title: "Next Year Leak",
        watched_on: "2027-01-01",
      }),
    ];

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: rawRows, error: null }),
      );

    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => entriesChain),
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    };

    const result = await getEntriesForYear(2026, mockClient as never);

    expect(entriesChain.gte).toHaveBeenCalledWith("watched_on", "2026-01-01");
    expect(entriesChain.lte).toHaveBeenCalledWith("watched_on", "2026-12-31");
    expect(result.map((entry) => entry.id)).toEqual(["jan-1", "dec-31"]);
  });

  it("returns empty array when unauthenticated or year is out of bounds", async () => {
    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    };

    expect(await getEntriesForYear(2026, mockClient as never)).toEqual([]);
    expect(await getEntriesForYear(1800, mockClient as never)).toEqual([]);
  });
});

describe("computeRecapHighlights & getYearlyRecap", () => {
  it("computes firstMovie, lastMovie, topMovie, and busiestMonth cleanly", () => {
    const entries = [
      makeDiaryEntry({
        id: "mid",
        title: "Summer Peak",
        watched_on: "2026-07-15",
        ownerScore: 9.5,
        partnerScore: 9.5,
      }),
      makeDiaryEntry({
        id: "first",
        title: "January Opener",
        watched_on: "2026-01-03",
        ownerScore: 7.0,
        partnerScore: 7.5,
      }),
      makeDiaryEntry({
        id: "july-2",
        title: "Another July Film",
        watched_on: "2026-07-22",
        ownerScore: 8.0,
        partnerScore: 8.0,
      }),
      makeDiaryEntry({
        id: "last",
        title: "December Finale",
        watched_on: "2026-12-28",
        ownerScore: 8.5,
        partnerScore: 8.5,
      }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);
    const highlights = computeRecapHighlights(entries, stats);

    expect(highlights.firstMovie?.id).toBe("first");
    expect(highlights.lastMovie?.id).toBe("last");
    expect(highlights.topMovie?.entryId).toBe("mid");
    expect(highlights.topMovie?.averageScore).toBe(9.5);
    expect(highlights.busiestMonth).toEqual({
      month: "2026-07",
      label: "Jul 2026",
      count: 2,
    });
  });

  it("returns null highlights when year has zero entries", () => {
    const stats = computeStats([], OWNER_ID, PARTNER_ID);
    expect(computeRecapHighlights([], stats)).toEqual({
      firstMovie: null,
      lastMovie: null,
      topMovie: null,
      busiestMonth: null,
    });
  });

  it("loads yearly recap with stats, highlights, labels, and availableYears", async () => {
    const mockEntries = [
      makeRawRow({
        id: "e-2026-dec",
        title: "December Winner",
        watched_on: "2026-12-10",
        runtime_min: 140,
        genres: ["Sci-Fi"],
        ownerScore: 9.0,
        partnerScore: 9.5,
      }),
      makeRawRow({
        id: "e-2026-feb",
        title: "February Opener",
        watched_on: "2026-02-02",
        runtime_min: 100,
        genres: ["Drama"],
        ownerScore: 7.0,
        partnerScore: 8.0,
      }),
      makeRawRow({
        id: "e-2025",
        title: "Last Year Film",
        watched_on: "2025-05-05",
        runtime_min: 95,
        genres: ["Comedy"],
        ownerScore: 8.0,
        partnerScore: 8.0,
      }),
    ];

    const mockProfiles = [
      {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: null,
        accent_color: "#a84b2f",
      },
      {
        id: PARTNER_ID,
        display_name: "Sam",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    ];

    const fromMock = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: mockProfiles, error: null }),
        };
      }

      let gteYearFilter = false;
      const chain = {
        select: vi.fn().mockReturnThis(),
        gte: vi.fn(() => {
          gteYearFilter = true;
          return chain;
        }),
        lte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
      };
      chain.order
        .mockImplementationOnce(() => chain)
        .mockImplementationOnce(() =>
          Promise.resolve({
            data: gteYearFilter
              ? mockEntries.filter((row) => row.watched_on.startsWith("2026-"))
              : mockEntries,
            error: null,
          }),
        );
      return chain;
    });

    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: fromMock,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    };

    const recap = await getYearlyRecap(2026, mockClient as never);

    expect(recap).not.toBeNull();
    expect(recap?.year).toBe(2026);
    expect(recap?.ownerLabel).toBe("Alex");
    expect(recap?.partnerLabel).toBe("Sam");
    expect(recap?.availableYears).toEqual([2026, 2025]);
    expect(recap?.stats.totalMovies).toBe(2);
    expect(recap?.stats.totalRuntimeMin).toBe(240);
    expect(recap?.firstMovie?.id).toBe("e-2026-feb");
    expect(recap?.lastMovie?.id).toBe("e-2026-dec");
    expect(recap?.topMovie?.entryId).toBe("e-2026-dec");
    expect(recap?.topMovie?.averageScore).toBe(9.25);
  });

  it("returns null from getYearlyRecap when unauthenticated", async () => {
    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    };

    expect(await getYearlyRecap(2026, mockClient as never)).toBeNull();
  });

  it("queries entries table exactly once when loading yearly recap", async () => {
    const mockEntries = [
      makeRawRow({
        id: "e-2025-nov",
        title: "Autumn Classic",
        watched_on: "2025-11-12",
        runtime_min: 130,
        genres: ["Drama"],
        ownerScore: 9.0,
        partnerScore: 9.0,
        poster_storage_path: `${OWNER_ID}/posters/autumn.jpg`,
      }),
      makeRawRow({
        id: "e-2025-feb",
        title: "Winter Opener",
        watched_on: "2025-02-04",
        runtime_min: 110,
        genres: ["Sci-Fi"],
        ownerScore: 7.5,
        partnerScore: 8.5,
      }),
      makeRawRow({
        id: "e-2026-jan",
        title: "Next Year Film",
        watched_on: "2026-01-10",
        runtime_min: 95,
        genres: ["Comedy"],
        ownerScore: 8.0,
        partnerScore: 8.0,
      }),
    ];

    const mockProfiles = [
      {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: null,
        accent_color: "#a84b2f",
      },
      {
        id: PARTNER_ID,
        display_name: "Sam",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    ];

    const fromMock = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: mockProfiles, error: null }),
        };
      }

      const chain = {
        select: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
      };
      chain.order
        .mockImplementationOnce(() => chain)
        .mockImplementationOnce(() =>
          Promise.resolve({ data: mockEntries, error: null }),
        );
      return chain;
    });

    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: fromMock,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({
            data: [
              {
                path: `${OWNER_ID}/posters/autumn.jpg`,
                signedUrl: "https://signed.example.com/posters/autumn.jpg",
                error: null,
              },
            ],
            error: null,
          }),
        })),
      },
    };

    const recap = await getYearlyRecap(2025, mockClient as never);

    expect(
      fromMock.mock.calls.filter(([table]) => table === "entries"),
    ).toHaveLength(1);
    expect(recap).not.toBeNull();
    expect(recap?.entries.map((entry) => entry.id)).toEqual([
      "e-2025-nov",
      "e-2025-feb",
    ]);
    expect(recap?.entries[0]?.posterSignedUrl).toBe(
      "https://signed.example.com/posters/autumn.jpg",
    );
    expect(recap?.stats.totalMovies).toBe(2);
    expect(recap?.firstMovie?.id).toBe("e-2025-feb");
    expect(recap?.lastMovie?.id).toBe("e-2025-nov");
    expect(recap?.topMovie?.entryId).toBe("e-2025-nov");
    expect(recap?.busiestMonth).toEqual({
      month: "2025-02",
      label: "Feb 2025",
      count: 1,
    });
  });
});

describe("OnThisDayBanner", () => {
  it("renders nothing when entries array is empty", () => {
    const { container } = render(
      createElement(OnThisDayBanner, { entries: [] }),
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders yearsAgo, watched date, movie link, and respects blind-rating isHidden", () => {
    const items: OnThisDayEntry[] = [
      {
        entry: makeDiaryEntry({
          id: "memory-1",
          title: "Past Lives",
          year: 2023,
          watched_on: "2025-12-04",
          ownerScore: 9.0,
          partnerScore: 8.5,
        }),
        yearsAgo: 1,
      },
      {
        entry: makeDiaryEntry({
          id: "memory-2",
          title: "Before Sunrise",
          year: 1995,
          watched_on: "2024-12-04",
          ownerScore: undefined,
          partnerScore: 9.5,
          partnerHidden: true,
        }),
        yearsAgo: 2,
      },
    ];

    render(createElement(OnThisDayBanner, { entries: items }));

    expect(screen.getByText(/on this day/i)).toBeInTheDocument();
    expect(screen.getByText("1 year ago")).toBeInTheDocument();
    expect(screen.getByText("2 years ago")).toBeInTheDocument();
    expect(screen.getByText("Past Lives")).toBeInTheDocument();
    expect(screen.getByText("Before Sunrise")).toBeInTheDocument();
    expect(screen.getByText(/Dec 4, 2025/)).toBeInTheDocument();
    expect(screen.getByText(/Dec 4, 2024/)).toBeInTheDocument();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/entries/memory-1",
      "/entries/memory-2",
    ]);

    // Visible scores render, hidden partner score (9.5) must NOT leak!
    expect(screen.getByText("9.0")).toBeInTheDocument();
    expect(screen.getByText("8.5")).toBeInTheDocument();
    expect(screen.queryByText("9.5")).not.toBeInTheDocument();
    expect(screen.getByText(/hidden/i)).toBeInTheDocument();
  });
});
