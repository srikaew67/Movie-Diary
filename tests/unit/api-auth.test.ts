// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreateClient } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

import { GET as meRouteGet } from "@/app/api/me/route";
import { requireAllowlistedApiUser } from "@/lib/supabase/api-auth";
import type { Database } from "@/types/database";

function createSupabaseMock({
  user = { id: "user-1", email: "owner@moviediary.test" } as {
    id: string;
    email?: string;
  } | null,
  authError = null as { message: string } | null,
  allowlisted = true,
  allowlistError = null as { message: string } | null,
} = {}) {
  const allowlistMaybeSingle = vi.fn().mockResolvedValue({
    data: allowlisted ? { email: "owner@moviediary.test" } : null,
    error: allowlistError,
  });
  const limit = vi.fn(() => ({ maybeSingle: allowlistMaybeSingle }));
  const ilikeMaybeSingle = vi.fn().mockResolvedValue({
    data: allowlisted ? { username: "Owner" } : null,
    error: null,
  });
  const ilike = vi.fn(() => ({ maybeSingle: ilikeMaybeSingle }));
  const allowedSelect = vi.fn(() => ({ limit, ilike }));

  const profileMaybeSingle = vi.fn().mockResolvedValue({
    data: {
      display_name: "Cinephile",
      avatar_url: null,
      accent_color: "#A84B2F",
    },
    error: null,
  });
  const profileEq = vi.fn(() => ({ maybeSingle: profileMaybeSingle }));
  const profileSelect = vi.fn(() => ({ eq: profileEq }));

  const from = vi.fn((table: string) => {
    if (table === "allowed_users") {
      return { select: allowedSelect };
    }
    if (table === "profiles") {
      return { select: profileSelect };
    }
    throw new Error(`Unexpected table query: ${table}`);
  });

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user },
        error: authError,
      }),
    },
    from,
  } as unknown as SupabaseClient<Database>;
}

describe("requireAllowlistedApiUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 JSON NextResponse when request is unauthenticated", async () => {
    const supabase = createSupabaseMock({ user: null });
    mockCreateClient.mockResolvedValueOnce(supabase);

    const result = await requireAllowlistedApiUser();

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
  });

  it("returns 401 JSON NextResponse when auth.getUser returns an error", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1", email: "owner@moviediary.test" },
      authError: { message: "Invalid JWT" },
    });
    mockCreateClient.mockResolvedValueOnce(supabase);

    const result = await requireAllowlistedApiUser();

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 403 JSON NextResponse when user is not allowlisted", async () => {
    const supabase = createSupabaseMock({ allowlisted: false });
    mockCreateClient.mockResolvedValueOnce(supabase);

    const result = await requireAllowlistedApiUser();

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      error: "Access restricted to allowlisted users.",
    });
  });

  it("returns 403 JSON NextResponse when allowlist lookup fails", async () => {
    const supabase = createSupabaseMock({
      allowlisted: false,
      allowlistError: { message: "RLS failure" },
    });
    mockCreateClient.mockResolvedValueOnce(supabase);

    const result = await requireAllowlistedApiUser();

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Access restricted to allowlisted users.",
    });
  });

  it("returns { supabase, user } when user is authenticated and allowlisted", async () => {
    const fakeUser = { id: "user-1", email: "owner@moviediary.test" };
    const supabase = createSupabaseMock({ user: fakeUser, allowlisted: true });
    mockCreateClient.mockResolvedValueOnce(supabase);

    const result = await requireAllowlistedApiUser();

    expect(result).not.toBeInstanceOf(NextResponse);
    expect(result).toEqual({ supabase, user: fakeUser });
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
  });

  it("uses an explicit client directly without calling createClient()", async () => {
    const fakeUser = { id: "user-2", email: "partner@moviediary.test" };
    const explicitClient = createSupabaseMock({
      user: fakeUser,
      allowlisted: true,
    });

    const result = await requireAllowlistedApiUser(explicitClient);

    expect(result).not.toBeInstanceOf(NextResponse);
    expect(result).toEqual({ supabase: explicitClient, user: fakeUser });
    expect(mockCreateClient).not.toHaveBeenCalled();
  });
});

describe("GET /api/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockCreateClient.mockResolvedValueOnce(createSupabaseMock({ user: null }));

    const response = await meRouteGet();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 403 when user is not allowlisted", async () => {
    mockCreateClient.mockResolvedValueOnce(
      createSupabaseMock({ allowlisted: false }),
    );

    const response = await meRouteGet();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Access restricted to allowlisted users.",
    });
  });

  it("returns 200 profile JSON when user is authenticated and allowlisted", async () => {
    mockCreateClient.mockResolvedValueOnce(createSupabaseMock({ allowlisted: true }));

    const response = await meRouteGet();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      displayName: "Cinephile",
      email: "owner@moviediary.test",
      avatarUrl: null,
      accentColor: "#A84B2F",
    });
  });
});
