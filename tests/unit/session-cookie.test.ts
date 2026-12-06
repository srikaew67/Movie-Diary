// @vitest-environment node

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCookiesSet = vi.fn();
const mockCookiesGetAll = vi.fn(() => []);
const mockCreateServerClient = vi.fn();
const mockCreateBrowserClient = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    getAll: mockCookiesGetAll,
    set: mockCookiesSet,
  })),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
  createBrowserClient: (...args: unknown[]) => mockCreateBrowserClient(...args),
}));

import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";
import { updateSession } from "@/lib/supabase/middleware";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import {
  parseBrowserCookies,
  serializeBrowserCookie,
  SESSION_MAX_AGE_SECONDS,
  withSessionCookieOptions,
} from "@/lib/supabase/session-cookie";

describe("7-day session cookie lifetime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it("defines SESSION_MAX_AGE_SECONDS as 7 days (604800 seconds)", () => {
    expect(SESSION_MAX_AGE_SECONDS).toBe(7 * 24 * 60 * 60);
    expect(SESSION_MAX_AGE_SECONDS).toBe(604800);
  });

  it("caps cookie maxAge to 7 days while preserving maxAge=0 deletions", () => {
    expect(
      withSessionCookieOptions({
        path: "/",
        sameSite: "lax",
        httpOnly: false,
        maxAge: 400 * 24 * 60 * 60,
      }),
    ).toEqual({
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 604800,
    });

    expect(
      withSessionCookieOptions({
        path: "/",
        maxAge: 0,
      }),
    ).toEqual({
      path: "/",
      maxAge: 0,
    });
  });

  it("parses and serializes browser cookies including '=' characters in base64 values", () => {
    const parsed = parseBrowserCookies(
      "sb-test-auth-token=base64-abc==; locale=th",
    );
    expect(parsed).toEqual([
      { name: "sb-test-auth-token", value: "base64-abc==" },
      { name: "locale", value: "th" },
    ]);

    const serialized = serializeBrowserCookie("sb-test-auth-token", "abc==", {
      path: "/",
      sameSite: "lax",
      secure: true,
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    expect(serialized).toContain("sb-test-auth-token=abc%3D%3D");
    expect(serialized).toContain("Max-Age=604800");
    expect(serialized).toContain("Path=/");
    expect(serialized).toContain("SameSite=Lax");
    expect(serialized).toContain("Secure");
  });

  it("overrides 400-day cookie maxAge to 7 days in server.ts createClient", async () => {
    mockCreateServerClient.mockReturnValue({});

    await createServerSupabaseClient();

    const optionsArg = mockCreateServerClient.mock.calls[0]?.[2] as {
      cookies: {
        setAll: (
          cookies: Array<{
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }>,
        ) => void;
      };
    };

    optionsArg.cookies.setAll([
      {
        name: "sb-proj-auth-token",
        value: "session-val",
        options: { path: "/", maxAge: 34560000 },
      },
      {
        name: "sb-proj-auth-token.0",
        value: "",
        options: { path: "/", maxAge: 0 },
      },
    ]);

    expect(mockCookiesSet).toHaveBeenNthCalledWith(
      1,
      "sb-proj-auth-token",
      "session-val",
      { path: "/", maxAge: 604800 },
    );
    expect(mockCookiesSet).toHaveBeenNthCalledWith(
      2,
      "sb-proj-auth-token.0",
      "",
      { path: "/", maxAge: 0 },
    );
  });

  it("overrides 400-day cookie maxAge to 7 days in middleware updateSession", async () => {
    mockCreateServerClient.mockImplementation(
      (
        _url: string,
        _key: string,
        options: {
          cookies: {
            setAll: (
              cookies: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>,
              headers: Record<string, string>,
            ) => void;
          };
        },
      ) => ({
        auth: {
          getUser: vi.fn().mockImplementation(async () => {
            options.cookies.setAll(
              [
                {
                  name: "sb-proj-auth-token",
                  value: "refreshed",
                  options: { path: "/", maxAge: 34560000 },
                },
              ],
              {},
            );
            return { data: { user: { id: "user-1" } }, error: null };
          }),
        },
      }),
    );

    const request = new NextRequest("http://localhost:3000/");
    const result = await updateSession(request);

    expect(result.response.cookies.get("sb-proj-auth-token")?.maxAge).toBe(
      604800,
    );
  });

  it("configures browser client cookie writer with 7-day cap when document exists", () => {
    const fakeDocument = { cookie: "" };
    vi.stubGlobal("document", fakeDocument);
    mockCreateBrowserClient.mockReturnValue({});

    createBrowserSupabaseClient();

    const optionsArg = mockCreateBrowserClient.mock.calls[0]?.[2] as {
      cookies: {
        setAll: (
          cookies: Array<{
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }>,
        ) => void;
      };
    };

    optionsArg.cookies.setAll([
      {
        name: "sb-proj-auth-token",
        value: "browser-val",
        options: { path: "/", sameSite: "lax", maxAge: 34560000 },
      },
    ]);

    expect(fakeDocument.cookie).toContain("Max-Age=604800");
    vi.unstubAllGlobals();
  });
});
