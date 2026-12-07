import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAddToWatchlistAction = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/app/watchlist/actions", () => ({
  addToWatchlistAction: (input: unknown) => mockAddToWatchlistAction(input),
}));

import { ExploreMoviesView } from "@/components/explore-movies-view";
import { I18nProvider, useI18n } from "@/components/i18n-provider";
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
    vi.stubGlobal("fetch", mockFetch);
  });

  it("renders initial trending movies, Watched/Watchlist statuses, and Log movie links", () => {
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
    expect(screen.getByRole("button", { name: /in watchlist/i })).toBeDisabled();

    const logLinks = screen.getAllByRole("link", { name: /log movie/i });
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

  it("opens full synopsis detail dialog when clicking a movie title/poster", async () => {
    render(
      <ExploreMoviesView
        initialMovies={SAMPLE_MOVIES}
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
    expect(dialog).toHaveTextContent("In the Mood for Love");
    expect(dialog).toHaveTextContent("Two neighbors form an intimate bond.");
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
      );
    });

    expect(await screen.findByText("Dark")).toBeInTheDocument();
    expect(screen.getAllByText(/^series$/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("link", { name: /log movie/i })).toHaveAttribute(
      "href",
      "/entries/new?tmdbId=99&type=tv",
    );
  });

  it("refetches movies in the new language when locale changes from th to en", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          page: 1,
          totalPages: 1,
          results: [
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
          ],
        }),
        { status: 200 },
      ),
    );

    const thaiMovies: TmdbMovieResult[] = [
      {
        tmdbId: 10,
        title: "ห้วงรักอารมณ์เสน่หา",
        originalTitle: "花樣年華",
        year: 2000,
        genres: ["ดราม่า", "โรแมนติก"],
        runtimeMin: null,
        overview: "เรื่องย่อภาษาไทย",
        posterPath: "/mood.jpg",
        tmdbRating: 8.1,
      },
    ];

    function SwitchLocaleButton() {
      const { setLocale } = useI18n();
      return (
        <button type="button" onClick={() => setLocale("en")}>
          Switch to English
        </button>
      );
    }

    render(
      <I18nProvider initialLocale="th">
        <SwitchLocaleButton />
        <ExploreMoviesView
          initialMovies={thaiMovies}
          initialPage={1}
          initialTotalPages={1}
        />
      </I18nProvider>,
    );

    expect(screen.getByText("ห้วงรักอารมณ์เสน่หา")).toBeInTheDocument();
    expect(screen.getAllByText("ดราม่า").length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole("button", { name: "Switch to English" }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/tmdb/explore?"),
      );
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("lang=en"),
      );
    });

    expect(
      await screen.findByText("In the Mood for Love"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Drama").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("ห้วงรักอารมณ์เสน่หา")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /details for in the mood for love/i }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Two neighbors form an intimate bond.");
    expect(dialog).toHaveTextContent("Romance");
    expect(dialog).not.toHaveTextContent("เรื่องย่อภาษาไทย");
  });
});
