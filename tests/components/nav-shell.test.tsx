import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("@/app/login/actions", () => ({
  signOutAction: vi.fn(),
}));

import { NavShell } from "@/components/nav-shell";

const EXPECTED_PATHS = [
  "/",
  "/entries/new",
  "/watchlist",
  "/stats",
  "/settings",
] as const;

describe("NavShell", () => {
  it("renders desktop and mobile navigation links, sign-out action, and TMDB attribution", () => {
    render(
      <NavShell>
        <div>Diary content</div>
      </NavShell>,
    );

    expect(screen.getByText("Diary content")).toBeInTheDocument();

    const desktopNav = screen.getByRole("navigation", {
      name: /primary navigation/i,
    });
    const mobileNav = screen.getByRole("navigation", {
      name: /mobile navigation/i,
    });

    for (const nav of [desktopNav, mobileNav]) {
      const hrefs = within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));

      for (const expectedPath of EXPECTED_PATHS) {
        expect(hrefs).toContain(expectedPath);
      }
    }

    const signOutButtons = screen.getAllByRole("button", {
      name: /sign out/i,
    });
    expect(signOutButtons.length).toBeGreaterThanOrEqual(1);
    expect(signOutButtons[0]?.closest("form")).not.toBeNull();

    expect(screen.getByLabelText(/tmdb/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      ),
    ).toBeInTheDocument();
  });
});
