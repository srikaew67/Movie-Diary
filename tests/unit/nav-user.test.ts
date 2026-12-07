// @vitest-environment node

import type { AuthUser, SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  cacheStores,
  mockGetCurrentUser,
  mockGetRequestSupabaseClient,
  mockGetDiaryProfiles,
} = vi.hoisted(() => ({
  cacheStores: [] as Array<Map<string, unknown>>,
  mockGetCurrentUser: vi.fn(),
  mockGetRequestSupabaseClient: vi.fn(),
  mockGetDiaryProfiles: vi.fn(),
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T): T => {
      const store = new Map<string, unknown>();
      cacheStores.push(store);
      return ((...args: unknown[]) => {
        const key = JSON.stringify(args);
        if (store.has(key)) {
          return store.get(key);
        }
        const result = fn(...(args as never[]));
        store.set(key, result);
        return result;
      }) as unknown as T;
    },
  };
});

vi.mock("@/lib/supabase/request-context", () => ({
  getCurrentUser: (client?: unknown) => mockGetCurrentUser(client),
  getRequestSupabaseClient: () => mockGetRequestSupabaseClient(),
}));

vi.mock("@/lib/entries", () => ({
  getDiaryProfiles: (client?: unknown) => mockGetDiaryProfiles(client),
}));

import { getNavShellUser } from "@/lib/nav-user";
import type { Database } from "@/types/database";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

function createAllowedUsersClient(
  maybeSingleImpl: () => Promise<{
    data: { username: string | null } | null;
    error: { message: string } | null;
  }>,
) {
  const maybeSingle = vi.fn(maybeSingleImpl);
  const ilike = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ ilike }));
  const from = vi.fn(() => ({ select }));

  return {
    client: { from } as unknown as SupabaseClient<Database>,
    from,
    select,
    ilike,
    maybeSingle,
  };
}

describe("getNavShellUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const store of cacheStores) {
      store.clear();
    }
  });

  it("returns undefined when getCurrentUser returns null", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const result = await getNavShellUser();

    expect(result).toBeUndefined();
    expect(mockGetCurrentUser).toHaveBeenCalledWith(undefined);
    expect(mockGetDiaryProfiles).not.toHaveBeenCalled();
    expect(mockGetRequestSupabaseClient).not.toHaveBeenCalled();
  });

  it("prefers trimmed profile.display_name and skips querying allowed_users", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: USER_ID,
      email: "alex@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValue([
      {
        id: PARTNER_ID,
        display_name: "Partner",
        avatar_url: null,
        avatarSignedUrl: null,
        accent_color: "#4A7C7C",
      },
      {
        id: USER_ID,
        display_name: "  Alex Cinema  ",
        avatar_url: "user-1/avatars/me.webp",
        avatarSignedUrl: "https://signed.test/me.webp",
        accent_color: "#C45D3A",
      },
    ]);

    const result = await getNavShellUser();

    expect(result).toEqual({
      displayName: "Alex Cinema",
      email: "alex@example.com",
      avatarUrl: "https://signed.test/me.webp",
      accentColor: "#C45D3A",
    });
    expect(mockGetRequestSupabaseClient).not.toHaveBeenCalled();
  });

  it("falls back to trimmed allowed_users.username when profile display_name is blank", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: USER_ID,
      email: "alex@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValue([
      {
        id: USER_ID,
        display_name: "   ",
        avatar_url: null,
        avatarSignedUrl: null,
        accent_color: null,
      },
    ]);

    const allowedMock = createAllowedUsersClient(async () => ({
      data: { username: "  alex_diary  " },
      error: null,
    }));
    mockGetRequestSupabaseClient.mockResolvedValue(allowedMock.client);

    const result = await getNavShellUser();

    expect(result).toEqual({
      displayName: "alex_diary",
      email: "alex@example.com",
      avatarUrl: null,
      accentColor: null,
    });
    expect(mockGetRequestSupabaseClient).toHaveBeenCalledTimes(1);
    expect(allowedMock.from).toHaveBeenCalledWith("allowed_users");
    expect(allowedMock.select).toHaveBeenCalledWith("username");
    expect(allowedMock.ilike).toHaveBeenCalledWith("email", "alex@example.com");
    expect(allowedMock.maybeSingle).toHaveBeenCalledTimes(1);
  });

  it("handles allowed_users rejection gracefully by falling back to email prefix", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: USER_ID,
      email: "alex@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValue([
      {
        id: USER_ID,
        display_name: null,
        avatar_url: null,
        avatarSignedUrl: null,
        accent_color: "#4A7C7C",
      },
    ]);

    const allowedMock = createAllowedUsersClient(async () => {
      throw new Error("DB connection timed out");
    });
    mockGetRequestSupabaseClient.mockResolvedValue(allowedMock.client);

    const result = await getNavShellUser();

    expect(result).toEqual({
      displayName: "alex",
      email: "alex@example.com",
      avatarUrl: null,
      accentColor: "#4A7C7C",
    });
  });

  it('handles allowed_users error payload and missing email by falling back to "Diary Member"', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({
      id: USER_ID,
      email: "@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValueOnce([]);

    const allowedMock = createAllowedUsersClient(async () => ({
      data: null,
      error: { message: "permission denied" },
    }));
    mockGetRequestSupabaseClient.mockResolvedValueOnce(allowedMock.client);

    const emptyPrefixResult = await getNavShellUser();
    expect(emptyPrefixResult).toEqual({
      displayName: "Diary Member",
      email: "@example.com",
      avatarUrl: null,
      accentColor: null,
    });

    for (const store of cacheStores) {
      store.clear();
    }

    mockGetCurrentUser.mockResolvedValueOnce({
      id: USER_ID,
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValueOnce([]);

    const noEmailResult = await getNavShellUser();
    expect(noEmailResult).toEqual({
      displayName: "Diary Member",
      email: null,
      avatarUrl: null,
      accentColor: null,
    });
    expect(mockGetRequestSupabaseClient).toHaveBeenCalledTimes(1);
  });

  it("validates profile.avatar_url via isSafeDiaryStoragePath() and rejects unsafe paths", async () => {
    const unsafePaths = [
      "../secret.jpg",
      "https://evil.example/avatar.jpg",
      "/etc/passwd.png",
      "user-1/avatars/not-an-image.txt",
    ];

    for (const unsafePath of unsafePaths) {
      for (const store of cacheStores) {
        store.clear();
      }
      mockGetCurrentUser.mockResolvedValueOnce({
        id: USER_ID,
        email: "alex@example.com",
      } as AuthUser);
      mockGetDiaryProfiles.mockResolvedValueOnce([
        {
          id: USER_ID,
          display_name: "Alex",
          avatar_url: unsafePath,
          avatarSignedUrl: "https://signed.test/should-not-leak.jpg",
          accent_color: null,
        },
      ]);

      const result = await getNavShellUser();
      expect(result?.avatarUrl).toBeNull();
    }

    for (const store of cacheStores) {
      store.clear();
    }
    mockGetCurrentUser.mockResolvedValueOnce({
      id: USER_ID,
      email: "alex@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValueOnce([
      {
        id: USER_ID,
        display_name: "Alex",
        avatar_url: "user-1/avatars/safe-avatar.png",
        avatarSignedUrl: "https://signed.test/safe-avatar.png",
        accent_color: null,
      },
    ]);

    const safeResult = await getNavShellUser();
    expect(safeResult?.avatarUrl).toBe("https://signed.test/safe-avatar.png");
  });

  it("deduplicates concurrent and repeated calls without explicit client via React.cache(), and bypasses cache for explicit client", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: USER_ID,
      email: "alex@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValue([
      {
        id: USER_ID,
        display_name: "Alex",
        avatar_url: "user-1/avatars/me.jpg",
        avatarSignedUrl: "https://signed.test/me.jpg",
        accent_color: "#C45D3A",
      },
    ]);

    const [concurrentA, concurrentB] = await Promise.all([
      getNavShellUser(),
      getNavShellUser(),
    ]);
    const repeated = await getNavShellUser();

    const expectedDefault = {
      displayName: "Alex",
      email: "alex@example.com",
      avatarUrl: "https://signed.test/me.jpg",
      accentColor: "#C45D3A",
    };

    expect(concurrentA).toEqual(expectedDefault);
    expect(concurrentB).toEqual(expectedDefault);
    expect(repeated).toEqual(expectedDefault);
    expect(mockGetCurrentUser).toHaveBeenCalledTimes(1);
    expect(mockGetDiaryProfiles).toHaveBeenCalledTimes(1);

    // Explicit client bypasses the shared React.cache() wrapper and forwards the client.
    const explicitAllowed = createAllowedUsersClient(async () => ({
      data: { username: "ExplicitMember" },
      error: null,
    }));

    mockGetCurrentUser.mockResolvedValue({
      id: PARTNER_ID,
      email: "partner@example.com",
    } as AuthUser);
    mockGetDiaryProfiles.mockResolvedValue([
      {
        id: PARTNER_ID,
        display_name: null,
        avatar_url: null,
        avatarSignedUrl: null,
        accent_color: "#4A7C7C",
      },
    ]);

    const explicitFirst = await getNavShellUser(explicitAllowed.client);
    const explicitSecond = await getNavShellUser(explicitAllowed.client);

    expect(explicitFirst).toEqual({
      displayName: "ExplicitMember",
      email: "partner@example.com",
      avatarUrl: null,
      accentColor: "#4A7C7C",
    });
    expect(explicitSecond).toEqual(explicitFirst);
    expect(mockGetCurrentUser).toHaveBeenCalledTimes(3);
    expect(mockGetCurrentUser).toHaveBeenNthCalledWith(2, explicitAllowed.client);
    expect(mockGetCurrentUser).toHaveBeenNthCalledWith(3, explicitAllowed.client);
    expect(mockGetDiaryProfiles).toHaveBeenCalledTimes(3);
    expect(mockGetDiaryProfiles).toHaveBeenNthCalledWith(
      2,
      explicitAllowed.client,
    );
    expect(mockGetDiaryProfiles).toHaveBeenNthCalledWith(
      3,
      explicitAllowed.client,
    );
    expect(explicitAllowed.from).toHaveBeenCalledTimes(2);
    expect(mockGetRequestSupabaseClient).not.toHaveBeenCalled();
  });
});
