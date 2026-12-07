import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSetTheme, mockSignOutAction } = vi.hoisted(() => ({
  mockSetTheme: vi.fn(),
  mockSignOutAction: vi.fn(),
}));

let mockResolvedTheme = "light";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: mockResolvedTheme,
    resolvedTheme: mockResolvedTheme,
    setTheme: mockSetTheme,
  }),
}));

vi.mock("@/app/login/actions", () => ({
  signOutAction: mockSignOutAction,
}));

import {
  PROFILE_UPDATED_EVENT,
  ProfileMenuToggle,
} from "@/components/profile-menu-toggle";

describe("ProfileMenuToggle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolvedTheme = "light";
  });

  it("renders trigger pill with name (without role badge), opens dropdown, and toggles Dark Mode", async () => {
    const user = userEvent.setup();

    render(
      <ProfileMenuToggle
        initialUser={{
          displayName: "Tonkhao",
          email: "srikaew@gmail.com",
          avatarUrl: null,
          accentColor: "#A84B2F",
        }}
      />,
    );

    const trigger = screen.getByRole("button", { name: /profile menu/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveTextContent("Tonkhao");
    expect(trigger).not.toHaveTextContent(/owner|partner/i);

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu");
    expect(menu).toBeVisible();
    expect(menu).toHaveTextContent("srikaew@gmail.com");

    const profileLink = screen.getByRole("menuitem", {
      name: /profile settings/i,
    });
    expect(profileLink).toHaveAttribute("href", "/settings?tab=profile");

    const appLink = screen.getByRole("menuitem", { name: /app settings/i });
    expect(appLink).toHaveAttribute("href", "/settings?tab=app");

    const themeButton = screen.getByRole("menuitem", { name: /dark mode/i });
    await user.click(themeButton);
    expect(mockSetTheme).toHaveBeenCalledWith("dark");

    expect(
      screen.getByRole("menuitem", { name: /ภาษาไทย/i }),
    ).toBeInTheDocument();

    const signOutItem = screen.getByRole("menuitem", { name: /sign out/i });
    expect(signOutItem.closest("form")).not.toBeNull();
  });

  it("shows Light Mode option when current resolvedTheme is dark and closes on Escape", async () => {
    const user = userEvent.setup();
    mockResolvedTheme = "dark";

    render(
      <ProfileMenuToggle
        initialUser={{
          displayName: "Mint",
          email: "mint@example.com",
        }}
      />,
    );

    const trigger = screen.getByRole("button", { name: /profile menu/i });
    await user.click(trigger);

    const lightModeBtn = screen.getByRole("menuitem", { name: /light mode/i });
    await user.click(lightModeBtn);
    expect(mockSetTheme).toHaveBeenCalledWith("light");

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeVisible();

    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("loads user info from /api/me when initialUser is omitted and refreshes on profile update", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          displayName: "TNK",
          email: "srikaew@gmail.com",
          avatarUrl: null,
          accentColor: "#A84B2F",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          displayName: "Tonkhao",
          email: "srikaew@gmail.com",
          avatarUrl: null,
          accentColor: "#4A7C7C",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(<ProfileMenuToggle />);

      expect(
        await screen.findByRole("button", { name: /tonkhao|tnk/i }),
      ).toHaveTextContent("TNK");

      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));

      expect(
        await screen.findByRole("button", { name: /tonkhao/i }),
      ).toHaveTextContent("Tonkhao");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("skips initial /api/me fetch when initialUser is provided, and still refreshes on PROFILE_UPDATED_EVENT", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        displayName: "Updated Name",
        email: "srikaew@gmail.com",
        avatarUrl: null,
        accentColor: "#4A7C7C",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(
        <ProfileMenuToggle
          initialUser={{
            displayName: "Initial Name",
            email: "srikaew@gmail.com",
          }}
        />,
      );

      const trigger = screen.getByRole("button", { name: /profile menu/i });
      expect(trigger).toHaveTextContent("Initial Name");
      expect(fetchMock).not.toHaveBeenCalled();

      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));

      expect(
        await screen.findByRole("button", { name: /updated name/i }),
      ).toHaveTextContent("Updated Name");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith("/api/me", {
        credentials: "same-origin",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
