import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const { mockRefresh } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

import { I18nProvider, useI18n } from "@/components/i18n-provider";
import { LanguageToggle } from "@/components/language-toggle";

function Probe() {
  const { locale, dict } = useI18n();
  return (
    <div>
      <span data-testid="active-locale">{locale}</span>
      <span data-testid="active-nav-diary">{dict.nav.diary}</span>
    </div>
  );
}

describe("LanguageToggle & I18nProvider", () => {
  it("switches between English and Thai, persists cookie, and refreshes router", async () => {
    const user = userEvent.setup();

    render(
      <I18nProvider initialLocale="en">
        <LanguageToggle />
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("active-locale")).toHaveTextContent("en");
    expect(screen.getByTestId("active-nav-diary")).toHaveTextContent("Diary");

    await user.click(screen.getByRole("button", { name: /ไทย/i }));

    expect(screen.getByTestId("active-locale")).toHaveTextContent("th");
    expect(screen.getByTestId("active-nav-diary")).toHaveTextContent("ไดอารี่");
    expect(document.cookie).toContain("movie-diary-locale=th");
    expect(mockRefresh).toHaveBeenCalled();
  });
});
