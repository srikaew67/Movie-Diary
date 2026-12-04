import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSetTheme = vi.fn();
let currentTheme: string | undefined = "system";

vi.mock("next-themes", () => ({
  ThemeProvider: ({
    children,
  }: {
    children: React.ReactNode;
    attribute?: string;
    defaultTheme?: string;
    enableSystem?: boolean;
    disableTransitionOnChange?: boolean;
  }) => <div data-testid="theme-provider">{children}</div>,
  useTheme: () => ({
    theme: currentTheme,
    setTheme: mockSetTheme,
  }),
}));

import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";

describe("ThemeToggle and ThemeProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentTheme = "system";
  });

  it("renders Light, Dark, and System options with accessible aria-pressed state", () => {
    currentTheme = "dark";
    render(<ThemeToggle />);

    const group = screen.getByRole("group", { name: /color theme/i });
    expect(group).toBeInTheDocument();

    const lightBtn = screen.getByRole("button", { name: /light/i });
    const darkBtn = screen.getByRole("button", { name: /dark/i });
    const systemBtn = screen.getByRole("button", { name: /system/i });

    expect(lightBtn).toHaveAttribute("aria-pressed", "false");
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    expect(systemBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("switches between light, dark, and system themes when clicked", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: /light/i }));
    expect(mockSetTheme).toHaveBeenCalledWith("light");

    await user.click(screen.getByRole("button", { name: /dark/i }));
    expect(mockSetTheme).toHaveBeenCalledWith("dark");

    await user.click(screen.getByRole("button", { name: /system/i }));
    expect(mockSetTheme).toHaveBeenCalledWith("system");
  });

  it("renders children inside ThemeProvider", () => {
    render(
      <ThemeProvider>
        <span>Inside theme</span>
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-provider")).toBeInTheDocument();
    expect(screen.getByText("Inside theme")).toBeInTheDocument();
  });
});
