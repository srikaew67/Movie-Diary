// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockRevalidatePath = vi.fn();
const mockUpdateTag = vi.fn();
const mockRemoveDiaryMediaObjects = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
  updateTag: (...args: unknown[]) => mockUpdateTag(...args),
}));

vi.mock("@/lib/storage", () => ({
  removeDiaryMediaObjects: (...args: unknown[]) =>
    mockRemoveDiaryMediaObjects(...args),
}));

import { updateProfileAction } from "@/app/(app)/settings/actions";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function buildProfileSupabase({
  userId = USER_ID as string | null,
  previousAvatar = "avatars/old.webp" as string | null,
  updateError = null as { message: string } | null,
} = {}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: previousAvatar !== null ? { avatar_url: previousAvatar } : null,
    error: null,
  });
  const selectEq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq: selectEq }));
  const updateEq = vi.fn().mockResolvedValue({ error: updateError });
  const update = vi.fn(() => ({ eq: updateEq }));

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
        error: null,
      }),
    },
    from: vi.fn(() => ({ select, update })),
  };
}

describe("updateProfileAction cache invalidation with updateTag", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls updateTag('diary-profiles') on successful display name, avatar change, and avatar removal", async () => {
    // 1. Display name update
    mockCreateClient.mockResolvedValue(buildProfileSupabase());
    const renameRes = await updateProfileAction({
      display_name: "New Name",
      accent_color: "#a84b2f",
    });
    expect(renameRes).toEqual({ error: null, success: true });
    expect(mockUpdateTag).toHaveBeenCalledExactlyOnceWith("diary-profiles");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");

    vi.clearAllMocks();

    // 2. Avatar change -> cleans up old avatar + updates tag
    mockCreateClient.mockResolvedValue(
      buildProfileSupabase({ previousAvatar: "avatars/old.webp" }),
    );
    const avatarRes = await updateProfileAction({
      display_name: "New Name",
      accent_color: "#a84b2f",
      avatar_url: "avatars/new.webp",
    });
    expect(avatarRes).toEqual({ error: null, success: true });
    expect(mockRemoveDiaryMediaObjects).toHaveBeenCalledWith(
      ["avatars/old.webp"],
      expect.anything(),
    );
    expect(mockUpdateTag).toHaveBeenCalledExactlyOnceWith("diary-profiles");

    vi.clearAllMocks();

    // 3. Avatar removal -> cleans up old avatar + updates tag
    mockCreateClient.mockResolvedValue(
      buildProfileSupabase({ previousAvatar: "avatars/new.webp" }),
    );
    const removeRes = await updateProfileAction({
      display_name: "New Name",
      accent_color: "#a84b2f",
      avatar_url: null,
    });
    expect(removeRes).toEqual({ error: null, success: true });
    expect(mockRemoveDiaryMediaObjects).toHaveBeenCalledWith(
      ["avatars/new.webp"],
      expect.anything(),
    );
    expect(mockUpdateTag).toHaveBeenCalledExactlyOnceWith("diary-profiles");
  });

  it("does not call updateTag when unauthenticated, validation fails, or DB update fails", async () => {
    mockCreateClient.mockResolvedValue(buildProfileSupabase({ userId: null }));
    const unauth = await updateProfileAction({
      display_name: "Name",
      accent_color: "#a84b2f",
    });
    expect(unauth.error).toBeTruthy();
    expect(mockUpdateTag).not.toHaveBeenCalled();

    mockCreateClient.mockResolvedValue(buildProfileSupabase());
    const badInput = await updateProfileAction({
      display_name: "   ",
      accent_color: "not-a-hex",
    });
    expect(badInput.error).toBeTruthy();
    expect(mockUpdateTag).not.toHaveBeenCalled();

    mockCreateClient.mockResolvedValue(
      buildProfileSupabase({ updateError: { message: "RLS denied" } }),
    );
    const dbErr = await updateProfileAction({
      display_name: "Name",
      accent_color: "#a84b2f",
    });
    expect(dbErr.error).toMatch(/RLS denied/);
    expect(mockUpdateTag).not.toHaveBeenCalled();
  });
});
