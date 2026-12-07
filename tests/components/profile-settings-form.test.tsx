import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockUpdateProfileAction = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/app/(app)/settings/actions", () => ({
  updateProfileAction: (input: unknown) => mockUpdateProfileAction(input),
}));

vi.mock("@/components/photo-uploader", () => ({
  PhotoUploader: ({
    label,
    onChange,
  }: {
    label?: string;
    onChange: (
      items: Array<{ storage_path: string; caption: string; previewUrl: string }>,
    ) => void;
  }) => (
    <div>
      <span>{label ?? "Upload avatar"}</span>
      <button
        type="button"
        onClick={() =>
          onChange([
            {
              storage_path: "11111111-1111-4111-8111-111111111111/avatars/new.webp",
              caption: "",
              previewUrl: "blob:new-avatar",
            },
          ])
        }
      >
        Mock upload avatar
      </button>
    </div>
  ),
}));

import { ProfileSettingsForm } from "@/app/(app)/settings/profile-form";

describe("ProfileSettingsForm with avatar", () => {
  it("renders existing avatar preview, allows removing it, and saves updated avatar_url", async () => {
    mockUpdateProfileAction.mockResolvedValue({ error: null, success: true });

    render(
      <ProfileSettingsForm
        initialDisplayName="Alex"
        initialAccentColor="#A84B2F"
        initialAvatarPath="11111111-1111-4111-8111-111111111111/avatars/old.png"
        initialAvatarSignedUrl="https://signed.example.com/old-avatar.png"
      />,
    );

    const avatarImages = screen.getAllByAltText(/alex profile picture/i);
    expect(avatarImages.length).toBeGreaterThanOrEqual(1);
    for (const img of avatarImages) {
      expect(img).toHaveAttribute(
        "src",
        "https://signed.example.com/old-avatar.png",
      );
    }

    fireEvent.click(screen.getByRole("button", { name: /remove photo/i }));
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));

    await waitFor(() => {
      expect(mockUpdateProfileAction).toHaveBeenCalledWith({
        display_name: "Alex",
        accent_color: "#A84B2F",
        avatar_url: null,
      });
    });

    mockUpdateProfileAction.mockClear();

    fireEvent.click(screen.getByRole("button", { name: /mock upload avatar/i }));
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));

    await waitFor(() => {
      expect(mockUpdateProfileAction).toHaveBeenCalledWith({
        display_name: "Alex",
        accent_color: "#A84B2F",
        avatar_url: "11111111-1111-4111-8111-111111111111/avatars/new.webp",
      });
    });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /save profile/i }),
      ).toBeDisabled();
    });
  });

  it("disables Save profile until a field changes and disables it again when reverted or saved", async () => {
    mockUpdateProfileAction.mockResolvedValue({ error: null, success: true });

    render(
      <ProfileSettingsForm
        initialDisplayName="Alex"
        initialAccentColor="#A84B2F"
      />,
    );

    const saveButton = screen.getByRole("button", { name: /save profile/i });
    expect(saveButton).toBeDisabled();

    const nameInput = screen.getByLabelText(/display name/i);
    fireEvent.change(nameInput, { target: { value: "Alexandria" } });
    expect(saveButton).toBeEnabled();

    fireEvent.change(nameInput, { target: { value: "  Alex  " } });
    expect(saveButton).toBeDisabled();

    fireEvent.change(nameInput, { target: { value: "Alexandria" } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockUpdateProfileAction).toHaveBeenCalledTimes(1);
    });
    expect(saveButton).toBeDisabled();
  });
});
