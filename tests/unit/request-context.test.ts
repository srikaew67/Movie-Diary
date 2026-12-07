// @vitest-environment node

import type { AuthUser, SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  cacheStores,
  mockCreateClient,
  mockCreateAdminClient,
  mockUnstableCache,
} = vi.hoisted(() => ({
  cacheStores: [] as Array<Map<string, unknown>>,
  mockCreateClient: vi.fn(),
  mockCreateAdminClient: vi.fn(),
  mockUnstableCache: vi.fn<
    (
      fn: (...args: unknown[]) => unknown,
      keyParts?: string[],
      options?: { tags?: string[]; revalidate?: number | false },
    ) => (...args: unknown[]) => unknown
  >((fn) => fn),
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

vi.mock("next/cache", () => ({
  unstable_cache: (
    fn: (...args: unknown[]) => unknown,
    keyParts?: string[],
    options?: { tags?: string[]; revalidate?: number | false },
  ) => mockUnstableCache(fn, keyParts, options),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

import { getDiaryProfiles, resolveRoleUserIds } from "@/lib/entries";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

describe("request-context auth and client deduplication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const store of cacheStores) {
      store.clear();
    }
  });

  it("deduplicates getRequestSupabaseClient() and getCurrentUser() within a request cache scope", async () => {
    const fakeUser = { id: OWNER_ID, email: "owner@example.com" } as AuthUser;
    const getUser = vi.fn().mockResolvedValue({
      data: { user: fakeUser },
      error: null,
    });
    const requestClient = {
      auth: { getUser },
    } as unknown as SupabaseClient<Database>;
    mockCreateClient.mockResolvedValue(requestClient);

    const [clientA, clientB] = await Promise.all([
      getRequestSupabaseClient(),
      getRequestSupabaseClient(),
    ]);
    const userA = await getCurrentUser();
    const userB = await getCurrentUser();

    expect(clientA).toBe(requestClient);
    expect(clientB).toBe(requestClient);
    expect(userA).toEqual(fakeUser);
    expect(userB).toEqual(fakeUser);
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it("returns null from getCurrentUser() when supabase.auth.getUser() returns an authError", async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: new Error("Invalid JWT"),
    });
    mockCreateClient.mockResolvedValue({
      auth: { getUser },
    } as unknown as SupabaseClient<Database>);

    const user = await getCurrentUser();

    expect(user).toBeNull();
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it("calls explicitClient.auth.getUser() directly without invoking createClient()", async () => {
    const fakeUser = {
      id: PARTNER_ID,
      email: "partner@example.com",
    } as AuthUser;
    const getUser = vi.fn().mockResolvedValue({
      data: { user: fakeUser },
      error: null,
    });
    const explicitClient = {
      auth: { getUser },
    } as unknown as SupabaseClient<Database>;

    const user = await getCurrentUser(explicitClient);

    expect(user).toEqual(fakeUser);
    expect(mockCreateClient).not.toHaveBeenCalled();
    expect(getUser).toHaveBeenCalledTimes(1);
  });
});

describe("entries request-cached profiles and role resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const store of cacheStores) {
      store.clear();
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("deduplicates default-client getDiaryProfiles() calls via React.cache and bypasses cache for explicit client", async () => {
    const profiles = [
      {
        id: OWNER_ID,
        display_name: "Owner",
        avatar_url: null,
        accent_color: null,
      },
    ];
    const order = vi.fn().mockResolvedValue({ data: profiles, error: null });
    const select = vi.fn(() => ({ order }));
    const from = vi.fn(() => ({ select }));

    mockCreateClient.mockResolvedValue({
      from,
    } as unknown as SupabaseClient<Database>);

    const first = await getDiaryProfiles();
    const second = await getDiaryProfiles();

    expect(first).toEqual(profiles);
    expect(second).toEqual(profiles);
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledTimes(1);

    const explicitOrder = vi
      .fn()
      .mockResolvedValue({ data: profiles, error: null });
    const explicitFrom = vi.fn(() => ({
      select: vi.fn(() => ({ order: explicitOrder })),
    }));
    const explicitClient = {
      from: explicitFrom,
    } as unknown as SupabaseClient<Database>;

    const explicitResult = await getDiaryProfiles(explicitClient);

    expect(explicitResult).toEqual(profiles);
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(explicitFrom).toHaveBeenCalledTimes(1);
  });

  it("resolves ownerUserId and partnerUserId from allowed_users and auth.admin.listUsers()", async () => {
    const select = vi.fn().mockResolvedValue({
      data: [
        { email: " Owner@Example.com ", role: "owner" },
        { email: "partner@example.com", role: "partner" },
      ],
      error: null,
    });
    const listUsers = vi.fn().mockResolvedValue({
      data: {
        users: [
          { id: OWNER_ID, email: "owner@example.com" },
          { id: PARTNER_ID, email: "PARTNER@EXAMPLE.COM" },
        ],
      },
      error: null,
    });

    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({ select })),
      auth: { admin: { listUsers } },
    });

    const roleIds = await resolveRoleUserIds();

    expect(roleIds).toEqual({
      ownerUserId: OWNER_ID,
      partnerUserId: PARTNER_ID,
    });
    expect(listUsers).toHaveBeenCalledWith({ page: 1, perPage: 200 });
    expect(mockUnstableCache).not.toHaveBeenCalled();
  });

  it("returns null role IDs when createAdminClient() returns null", async () => {
    mockCreateAdminClient.mockReturnValue(null);

    const roleIds = await resolveRoleUserIds();

    expect(roleIds).toEqual({
      ownerUserId: null,
      partnerUserId: null,
    });
  });

  it("wraps role resolution in unstable_cache with 1h TTL and diary-roles tag outside test runtime", async () => {
    vi.stubEnv("VITEST", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();

    mockCreateAdminClient.mockReturnValue(null);
    const entriesProd = await import("@/lib/entries");
    const roleIds = await entriesProd.resolveRoleUserIds();

    expect(roleIds).toEqual({
      ownerUserId: null,
      partnerUserId: null,
    });
    expect(mockUnstableCache).toHaveBeenCalledWith(
      expect.any(Function),
      ["diary-role-user-ids"],
      {
        tags: ["diary-roles"],
        revalidate: 3600,
      },
    );
  });

  it("rejects inside unstable_cache callback on transient errors so failures are not cached, while resolveRoleUserIds() falls back to nulls", async () => {
    vi.stubEnv("VITEST", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();

    const entriesProd = await import("@/lib/entries");
    const cachedCallback = mockUnstableCache.mock.calls[0]?.[0] as
      (() => Promise<unknown>) | undefined;
    expect(cachedCallback).toBeTypeOf("function");

    // 1. allowed_users error
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "db timeout" },
        }),
      })),
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: { users: [] },
            error: null,
          }),
        },
      },
    });

    await expect(cachedCallback!()).rejects.toThrow(
      "Failed to fetch allowed_users",
    );
    await expect(entriesProd.resolveRoleUserIds()).resolves.toEqual({
      ownerUserId: null,
      partnerUserId: null,
    });

    // 2. auth.admin.listUsers error
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockResolvedValue({
          data: [{ email: "owner@example.com", role: "owner" }],
          error: null,
        }),
      })),
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: { users: [] },
            error: { message: "auth rate limit" },
          }),
        },
      },
    });

    await expect(cachedCallback!()).rejects.toThrow(
      "Failed to list auth users",
    );
    await expect(entriesProd.resolveRoleUserIds()).resolves.toEqual({
      ownerUserId: null,
      partnerUserId: null,
    });

    // 3. Thrown network rejection
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockRejectedValue(new Error("network failure")),
      })),
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: { users: [] },
            error: null,
          }),
        },
      },
    });

    await expect(cachedCallback!()).rejects.toThrow("network failure");
    await expect(entriesProd.resolveRoleUserIds()).resolves.toEqual({
      ownerUserId: null,
      partnerUserId: null,
    });
  });
});
