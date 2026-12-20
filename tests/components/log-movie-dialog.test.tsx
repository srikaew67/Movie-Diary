import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/(auth)/login/actions", () => ({
  signOutAction: vi.fn(),
}));

vi.mock("@/app/(app)/entries/actions", () => ({
  createEntryAction: vi.fn(),
}));

vi.mock("@/app/(app)/watchlist/actions", () => ({
  addToWatchlistAction: vi.fn(),
}));

import { NewEntryForm } from "@/app/(app)/entries/new/new-entry-form";
import { AddToWatchlistForm } from "@/app/(app)/watchlist/add-to-watchlist-form";
import {
  LogMovieProvider,
  LogMovieTrigger,
} from "@/components/log-movie-dialog";
import { NavShell } from "@/components/nav-shell";

describe("LogMovieDialog & LogMovieTrigger", () => {
  it("opens the Log a Movie popup dialog from a LogMovieTrigger inside NavShell without Log Movie in the navbar", async () => {
    render(
      <NavShell>
        <LogMovieTrigger>+ Log a movie</LogMovieTrigger>
      </NavShell>,
    );

    const desktopNav = screen.getByRole("navigation", {
      name: /primary navigation/i,
    });
    const mobileNav = screen.getByRole("navigation", {
      name: /mobile navigation/i,
    });
    expect(
      within(desktopNav).queryByRole("link", { name: /log movie/i }),
    ).not.toBeInTheDocument();
    expect(
      within(mobileNav).queryByRole("link", { name: /log movie/i }),
    ).not.toBeInTheDocument();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("1. What did you watch?"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: /\+ log a movie/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByRole("heading", { name: /save a memory/i }),
    ).toBeInTheDocument();
    expect(
      await within(dialog).findByText("1. What did you watch?"),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("link", { name: /back to diary/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: /cancel/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("1. What did you watch?"),
    ).not.toBeInTheDocument();
  });

  it("opens popup via LogMovieTrigger inside provider while preserving /entries/new href", async () => {
    render(
      <LogMovieProvider>
        <LogMovieTrigger>Log a movie</LogMovieTrigger>
      </LogMovieProvider>,
    );

    expect(
      screen.queryByText("1. What did you watch?"),
    ).not.toBeInTheDocument();

    const link = screen.getByRole("link", { name: /log a movie/i });
    expect(link).toHaveAttribute("href", "/entries/new");

    fireEvent.click(link);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      await within(dialog).findByText("1. What did you watch?"),
    ).toBeInTheDocument();
  });

  it("renders NewEntryForm inDialog mode without Back to diary and invokes onCancel", () => {
    const onCancel = vi.fn();

    render(
      <NewEntryForm
        initialWatchedOn="2026-12-06"
        inDialog
        onCancel={onCancel}
      />,
    );

    expect(
      screen.queryByRole("link", { name: /back to diary/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["entry form", () => <NewEntryForm initialWatchedOn="2026-12-06" />],
    ["watchlist form", () => <AddToWatchlistForm />],
  ])(
    "looks up movies in the %s without pressing Enter",
    async (_name, form) => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
        Response.json({
          results: [
            {
              tmdbId: 21,
              title: "Arrival",
              year: 2016,
              genres: [],
              originalTitle: null,
              posterPath: null,
              runtimeMin: null,
              overview: null,
            },
          ],
        }),
      );
      try {
        render(form());
        fireEvent.change(
          screen.getByRole("searchbox", { name: /search tmdb/i }),
          {
            target: { value: "Arrival" },
          },
        );

        expect(fetchSpy).not.toHaveBeenCalled();
        expect(
          await screen.findByRole("button", { name: /arrival/i }),
        ).toBeInTheDocument();
        expect(fetchSpy.mock.calls[0][0]).toContain("q=Arrival");
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );
});

it("closes a draft immediately without confirmation", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(
    <LogMovieProvider>
      <LogMovieTrigger>Log movie</LogMovieTrigger>
    </LogMovieProvider>,
  );
  fireEvent.click(screen.getByText("Log movie"));
  fireEvent.change(await screen.findByLabelText(/shared memory/i), {
    target: { value: "Birthday" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});
