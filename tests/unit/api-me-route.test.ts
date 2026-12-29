// @vitest-environment node

import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAllowlistedApiUser = vi.fn();
const mockGetSignedMediaUrls = vi.fn();

vi.mock("@/lib/supabase/api-auth", () => ({
  requireAllowlistedApiUser: () => mockRequireAllowlistedApiUser(),
}));

vi.mock("@/lib/storage", () => ({
  getSignedMediaUrls: (...args: unknown[]) => mockGetSignedMediaUrls(...args),
  isTestRuntime: () => true,
}));

import { GET } from "@/app/api/me/route";

describe("GET /api/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns auth failure response when requireAllowlistedApiUser rejects", async () => {
    mockRequireAllowlistedApiUser.mockResolvedValue(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    );
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns signed avatar and profile display name when present", async () => {
    const supabase = {
      from: vi.fn((table: string) => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data:
                table === "profiles"
                  ? {
                      display_name: "Tonkhao",
                      avatar_url: "user/avatars/me.webp",
                      accent_color: "#a84b2f",
                    }
                  : null,
            }),
          })),
          ilike: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { username: "tnk" },
            }),
          })),
        })),
      })),
    };
    mockRequireAllowlistedApiUser.mockResolvedValue({
      supabase,
      user: { id: "u1", email: "tonkhao@example.com" },
    });
    mockGetSignedMediaUrls.mockResolvedValue({
      "user/avatars/me.webp": "https://signed.example.com/me.webp",
    });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({
      displayName: "Tonkhao",
      email: "tonkhao@example.com",
      avatarUrl: "https://signed.example.com/me.webp",
      accentColor: "#a84b2f",
    });
  });

  it("falls back to allowed username, email prefix, and Diary Member when profile fields are missing", async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                display_name: "   ",
                avatar_url: "../unsafe.png",
                accent_color: null,
              },
            }),
          })),
          ilike: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null }),
          })),
        })),
      })),
    };
    mockRequireAllowlistedApiUser.mockResolvedValue({
      supabase,
      user: { id: "u2", email: null },
    });

    const res = await GET();
    expect(await res.json()).toEqual({
      displayName: "Diary Member",
      email: null,
      avatarUrl: null,
      accentColor: null,
    });
    expect(mockGetSignedMediaUrls).not.toHaveBeenCalled();
  });
});
