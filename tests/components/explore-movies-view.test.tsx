import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockAddToWatchlistAction = vi.fn();

vi.mock("@/app/(app)/watchlist/actions", () => ({
  addToWatchlistAction: (input: unknown) => mockAddToWatchlistAction(input),
}));

import { ExploreMoviesView } from "@/components/explore-movies-view";
import type { TmdbMovieResult } from "@/lib/tmdb";

const SAMPLE_MOVIES: TmdbMovieResult[] = [
  {
    tmdbId: 10,
    title: "In the Mood for Love",
    originalTitle: "花樣年華",
    year: 2000,
    genres: ["Drama", "Romance"],
    runtimeMin: null,
    overview: "Two neighbors form an intimate bond.",
    posterPath: "/mood.jpg",
    tmdbRating: 8.1,
  },
  {
    tmdbId: 20,
    title: "Spirited Away",
    originalTitle: "千と千尋の神隠し",
    year: 2001,
    genres: ["Animation"],
    runtimeMin: null,
    overview: "Chihiro enters a world of spirits.",
    posterPath: "/spirited.jpg",
    tmdbRating: 8.5,
  },
];

describe("ExploreMoviesView", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders initial trending movies, Watched/Watchlist statuses, and Save memory links", () => {
    render(
      <ExploreMoviesView
        initialMovies={SAMPLE_MOVIES}
        initialPage={1}
        initialTotalPages={3}
        initialWatchlistTmdbIds={[20]}
        initialWatchedTmdbIds={[10]}
      />,
    );

    expect(screen.getByText("In the Mood for Love")).toBeInTheDocument();
    expect(screen.getByText("Spirited Away")).toBeInTheDocument();
    expect(screen.getByText(/watched/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /in watchlist/i }),
    ).toBeDisabled();

    const logLinks = screen.getAllByRole("link", { name: /save memory/i });
    expect(logLinks[0]).toHaveAttribute("href", "/entries/new?tmdbId=10");
  });

  it("switches category tab via /api/tmdb/explore and adds a movie to watchlist", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          page: 1,
          totalPages: 2,
          results: [
            {
              tmdbId: 30,
              title: "Dune: Part Two",
              originalTitle: "Dune: Part Two",
              year: 2024,
              genres: ["Science Fiction"],
              runtimeMin: null,
              overview: "Paul Atreides unites with Chani and the Fremen.",
              posterPath: "/dune2.jpg",
              tmdbRating: 8.3,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    mockAddToWatchlistAction.mockResolvedValueOnce({
      error: null,
      watchlistId: "wl-1",
      alreadyExists: false,
    });

    render(
      <ExploreMoviesView
        initialMovies={SAMPLE_MOVIES}
        initialPage={1}
        initialTotalPages={1}
        initialWatchlistTmdbIds={[]}
        initialWatchedTmdbIds={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /now playing/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/tmdb/explore?category=now_playing"),
        { signal: expect.any(AbortSignal) },
      );
    });

    expect(await screen.findByText("Dune: Part Two")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /\+ watchlist/i }));

    await waitFor(() => {
      expect(mockAddToWatchlistAction).toHaveBeenCalledWith({
        tmdbMovie: expect.objectContaining({ tmdbId: 30 }),
      });
    });

    expect(
      await screen.findByRole("button", { name: /in watchlist/i }),
    ).toBeDisabled();
  });

  it("searches after typing stops, without submitting the form", async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({ page: 1, totalPages: 1, results: [SAMPLE_MOVIES[1]] }),
    );
    render(
      <ExploreMoviesView
        initialMovies={[SAMPLE_MOVIES[0]]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );
    const search = screen.getByRole("searchbox");

    fireEvent.change(search, { target: { value: "Sp" } });
    fireEvent.change(search, { target: { value: "Spirited" } });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(await screen.findByText("Spirited Away")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toContain("q=Spirited");
  });

  it.each([
    { page: 1, totalPages: 1 },
    { page: 1, totalPages: 1, results: "not an array" },
    { page: 0, totalPages: 1, results: [SAMPLE_MOVIES[1]] },
    { page: 1, totalPages: "2", results: [SAMPLE_MOVIES[1]] },
  ])("keeps the existing results when an HTTP 200 contains an invalid page %#", async (payload) => {
    mockFetch.mockResolvedValueOnce(Response.json(payload));
    render(
      <ExploreMoviesView
        initialMovies={[SAMPLE_MOVIES[0]]}
        initialPage={1}
        initialTotalPages={2}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByText("In the Mood for Love")).toBeInTheDocument();
    expect(screen.queryByText("Spirited Away")).not.toBeInTheDocument();
  });

  it("accepts an empty valid page", async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({ page: 1, totalPages: 1, results: [] }),
    );
    render(
      <ExploreMoviesView
        initialMovies={[SAMPLE_MOVIES[0]]}
        initialPage={1}
        initialTotalPages={2}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() =>
      expect(screen.queryByText("In the Mood for Love")).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not load page two for a failed replacement search", async () => {
    const movie = { ...SAMPLE_MOVIES[1], mediaType: "movie" };
    const series = { ...movie, mediaType: "tv", title: "Spirited Away Series" };
    mockFetch
      .mockResolvedValueOnce(Response.json({ error: "Search failed" }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ page: 1, totalPages: 2, results: [movie] }))
      .mockResolvedValueOnce(Response.json({ page: 2, totalPages: 2, results: [series] }));
    render(
      <ExploreMoviesView
        initialMovies={[SAMPLE_MOVIES[0]]}
        initialPage={1}
        initialTotalPages={2}
      />,
    );
    const search = screen.getByRole("button", { name: /^search$/i });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Spirited" } });
    fireEvent.click(search);

    expect(await screen.findByRole("alert")).toHaveTextContent("Search failed");
    expect(screen.getByText("In the Mood for Love")).toBeVisible();
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument();

    fireEvent.click(search);
    expect(await screen.findByText(movie.title)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /load more/i }));
    expect(await screen.findByText(series.title)).toBeVisible();
    expect(screen.getByText(movie.title)).toBeVisible();
    const [, request] = mockFetch.mock.lastCall![0].split("?");
    expect(Object.fromEntries(new URLSearchParams(request))).toMatchObject({
      q: "Spirited",
      type: "all",
      page: "2",
    });
  });

  it("does not append after a failed browse filter change", async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({ error: "Browse failed" }, { status: 503 }),
    );
    render(
      <ExploreMoviesView
        initialMovies={SAMPLE_MOVIES}
        initialPage={1}
        initialTotalPages={2}
      />,
    );
    fireEvent.change(screen.getByRole("combobox", { name: /all genres/i }), {
      target: { value: "18" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Browse failed");
    expect(screen.getByText("Spirited Away")).toBeVisible();
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("reloads browse results when a failed search is cleared", async () => {
    mockFetch
      .mockResolvedValueOnce(Response.json({ error: "Search failed" }, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ page: 1, totalPages: 2, results: [SAMPLE_MOVIES[1]] }),
      );
    render(
      <ExploreMoviesView
        initialMovies={[SAMPLE_MOVIES[0]]}
        initialPage={1}
        initialTotalPages={2}
      />,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Missing" } });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Search failed");

    fireEvent.click(screen.getByRole("button", { name: /^clear$/i }));

    expect(await screen.findByText("Spirited Away")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const [, request] = mockFetch.mock.lastCall![0].split("?");
    expect(new URLSearchParams(request).has("q")).toBe(false);
  });

  it("keeps the search text and filters and sorts its loaded results", async () => {
    const older = {
      ...SAMPLE_MOVIES[0],
      title: "Love Again",
      releaseDate: "2000-01-01",
    };
    const newer = {
      ...older,
      tmdbId: 22,
      title: "Love Later",
      releaseDate: "2000-10-01",
    };
    mockFetch.mockResolvedValueOnce(
      Response.json({
        page: 1,
        totalPages: 1,
        results: [older, SAMPLE_MOVIES[1], newer],
      }),
    );
    render(
      <ExploreMoviesView
        initialMovies={[]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "Love" } });
    expect(await screen.findByText("Love Again")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: /all genres/i }), {
      target: { value: "18" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: /^sort$/i }), {
      target: { value: "primary_release_date.desc" },
    });

    expect(search).toHaveValue("Love");
    expect(screen.getByRole("button", { name: /now playing/i })).toBeDisabled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Spirited Away")).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole("button", { name: /details for love/i })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Details for Love Later", "Details for Love Again"]);
  });

  it("can load the next search page when the genre hides every loaded title", async () => {
    mockFetch
      .mockResolvedValueOnce(
        Response.json({ page: 1, totalPages: 2, results: [SAMPLE_MOVIES[1]] }),
      )
      .mockResolvedValueOnce(
        Response.json({ page: 2, totalPages: 2, results: [SAMPLE_MOVIES[0]] }),
      );
    render(
      <ExploreMoviesView
        initialMovies={[]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Love" },
    });
    expect(await screen.findByText("Spirited Away")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: /all genres/i }), {
      target: { value: "18" },
    });
    expect(screen.queryByText("Spirited Away")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /load more/i }));

    expect(await screen.findByText("In the Mood for Love")).toBeInTheDocument();
    expect(mockFetch.mock.calls[1][0]).toContain("page=2");
    expect(mockFetch.mock.calls[1][0]).toContain("q=Love");
  });

  it("clears the search field and puts focus back in it", () => {
    render(
      <ExploreMoviesView
        initialMovies={[]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "Spirited" } });
    const clear = screen.getByRole("button", { name: /^clear$/i });
    clear.focus();
    fireEvent.click(clear);

    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
    expect(clear).not.toBeInTheDocument();
  });

  it("submitting searches immediately and ignores the previous response after a new search", async () => {
    const older = Promise.withResolvers<Response>();
    mockFetch
      .mockReturnValueOnce(older.promise)
      .mockResolvedValueOnce(
        Response.json({ page: 1, totalPages: 1, results: [SAMPLE_MOVIES[1]] }),
      );
    render(
      <ExploreMoviesView
        initialMovies={[]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );
    const searchbox = screen.getByRole("searchbox");
    const searchButton = screen.getByRole("button", { name: /^search$/i });

    fireEvent.change(searchbox, { target: { value: "Mood" } });
    fireEvent.click(searchButton);
    expect(mockFetch.mock.calls[0][0]).toContain("q=Mood");

    fireEvent.change(searchbox, { target: { value: "Spirited" } });
    expect(mockFetch.mock.calls[0][1].signal.aborted).toBe(true);
    expect(await screen.findByText("Spirited Away")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);

    await act(async () => {
      older.resolve(
        Response.json({ page: 1, totalPages: 1, results: [SAMPLE_MOVIES[0]] }),
      );
    });
    expect(screen.getByText("Spirited Away")).toBeInTheDocument();
    expect(screen.queryByText("In the Mood for Love")).not.toBeInTheDocument();
  });

  it("warms only the hovered card after a short pause", () => {
    vi.useFakeTimers();
    try {
      mockFetch.mockResolvedValueOnce(Response.json({}));
      render(<ExploreMoviesView initialMovies={SAMPLE_MOVIES.map(movie => ({...movie}))} initialPage={1} initialTotalPages={1} />);
      const [first, second] = screen.getAllByRole("button", {name: /details for/i});
      fireEvent.mouseEnter(first);
      vi.advanceTimersByTime(100);
      fireEvent.mouseLeave(first);
      fireEvent.mouseEnter(second);
      vi.advanceTimersByTime(200);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch.mock.calls[0][0]).toContain("id=" + SAMPLE_MOVIES[1].tmdbId);
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts on pointer down and reuses details when reopening the same card", async () => {
    mockFetch.mockResolvedValueOnce(Response.json({
      runtime: "1h 38m", date: null,
    }));
    render(<ExploreMoviesView initialMovies={[{...SAMPLE_MOVIES[0]}]} initialPage={1} initialTotalPages={1} />);
    const card = screen.getByRole("button", {name: /details for in the mood/i});
    expect(mockFetch).not.toHaveBeenCalled();
    fireEvent.pointerDown(card);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    fireEvent.click(card);
    expect(await screen.findByText("1h 38m")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"Close"}));
    fireEvent.click(card);
    expect(await screen.findByText("1h 38m")).toBeVisible();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("opens full synopsis detail dialog when clicking a movie title/poster", async () => {
    mockFetch.mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json({
        runtime: "1h 38m", date: "2000-09-29",
      }));
    render(
      <ExploreMoviesView
        initialMovies={[{ ...SAMPLE_MOVIES[0], releaseDate: "2000-09-29" }]}
        initialPage={1}
        initialTotalPages={1}
        initialWatchlistTmdbIds={[]}
        initialWatchedTmdbIds={[]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /details for in the mood for love/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector("img")).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w500/mood.jpg",
    );
    expect(dialog).toHaveTextContent("In the Mood for Love");
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(dialog).toHaveTextContent("Sep 29, 2000");
    fireEvent.click(retry);
    expect(await screen.findByText("1h 38m")).toBeVisible();
    expect(mockFetch.mock.calls[0][0]).toBe("/api/tmdb/details?type=movie&id=10");
    expect(dialog.querySelectorAll("img")).toHaveLength(1);
    expect(dialog).toHaveTextContent("1h 38m");
    expect(dialog).toHaveTextContent("Sep 29, 2000");
    expect(dialog).toHaveTextContent("Two neighbors form an intimate bond.");
  });

  it("shows diary status from the newly fetched results on the card and in details", async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({
        page: 1,
        totalPages: 1,
        results: [
          { ...SAMPLE_MOVIES[0], isWatched: true, isInWatchlist: true },
        ],
      }),
    );
    render(
      <ExploreMoviesView
        initialMovies={[]}
        initialPage={1}
        initialTotalPages={1}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /now playing/i }));

    expect(await screen.findByText(/^watched$/i)).toBeVisible();
    expect(
      screen.getByRole("button", { name: /in watchlist/i }),
    ).toBeDisabled();

    mockFetch.mockResolvedValueOnce(Response.json({runtime: null, date: null}));
    fireEvent.click(
      screen.getByRole("button", { name: /details for in the mood for love/i }),
    );
    expect(await screen.findByRole("dialog")).toHaveTextContent("Watched");
  });

  it("switches to Series filter via type=tv, shows Series badge, and links Log with type=tv", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          page: 1,
          totalPages: 1,
          results: [
            {
              tmdbId: 99,
              mediaType: "tv",
              title: "Dark",
              originalTitle: "Dark",
              year: 2017,
              genres: ["Drama", "Mystery"],
              runtimeMin: 55,
              overview: "Four families uncover a mystery.",
              posterPath: "/dark.jpg",
              tmdbRating: 8.4,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    render(
      <ExploreMoviesView
        initialMovies={SAMPLE_MOVIES}
        initialPage={1}
        initialTotalPages={1}
        initialWatchlistTmdbIds={[]}
        initialWatchedTmdbIds={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^series$/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("type=tv"),
        { signal: expect.any(AbortSignal) },
      );
    });

    expect(await screen.findByText("Dark")).toBeInTheDocument();
    expect(screen.getAllByText(/^series$/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("link", { name: /save memory/i })).toHaveAttribute(
      "href",
      "/entries/new?tmdbId=99&type=tv",
    );
  });
});
