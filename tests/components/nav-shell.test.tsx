import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("@/app/(auth)/login/actions", () => ({
  signOutAction: vi.fn(),
}));

import { NavShell } from "@/components/nav-shell";

const EXPECTED_PATHS = [
  "/",
  "/explore",
  "/watchlist",
  "/stats",
  "/settings",
] as const;

describe("NavShell", () => {
  it("renders desktop and mobile navigation links, profile menu toggle with sign-out, and TMDB attribution", async () => {
    const user = userEvent.setup();
    render(
      <NavShell
        initialUser={{
          displayName: "Tonkhao",
          email: "srikaew@gmail.com",
        }}
      >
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
      expect(hrefs).not.toContain("/entries/new");
    }

    const profileTrigger = screen.getByRole("button", {
      name: /profile menu/i,
    });
    await user.click(profileTrigger);

    const signOutItem = screen.getByRole("menuitem", { name: /sign out/i });
    expect(signOutItem.closest("form")).not.toBeNull();

    expect(screen.getByLabelText(/tmdb/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      ),
    ).toBeInTheDocument();
  });
});
