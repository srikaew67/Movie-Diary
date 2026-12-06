import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SettingsTabs } from "@/components/settings-tabs";

describe("SettingsTabs", () => {
  it("separates Profile settings and App settings into distinct tabs", async () => {
    const user = userEvent.setup();
    render(
      <SettingsTabs
        profileContent={<div>Profile editor content</div>}
        appContent={<div>Theme and export content</div>}
      />,
    );

    const profileTab = screen.getByRole("tab", { name: /profile/i });
    const appTab = screen.getByRole("tab", { name: /app settings/i });

    expect(profileTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Profile editor content")).toBeVisible();

    await user.click(appTab);

    expect(appTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Theme and export content")).toBeVisible();
  });
});
