// @vitest-environment node

import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUpdateSession = vi.fn();

vi.mock("@/lib/supabase/middleware", () => ({
  updateSession: (...args: unknown[]) => mockUpdateSession(...args),
}));

import { config, proxy } from "@/proxy";

function createSupabaseMock({
  allowlisted = true,
  allowlistError = null,
  signOut = vi.fn().mockResolvedValue({ error: null }),
}: {
  allowlisted?: boolean;
  allowlistError?: { message: string } | null;
  signOut?: ReturnType<typeof vi.fn>;
} = {}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: allowlisted ? { email: "owner@moviediary.test" } : null,
    error: allowlistError,
  });
  const limit = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ limit }));
  const from = vi.fn((table: string) => {
    if (table === "allowed_users") {
      return { select };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return {
    auth: { signOut },
    from,
  };
}

describe("auth route protection proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["/api/tmdb/search?q=alien", false],
    ["/api/tmdb/explore/", false],
    ["/api/tmdb/details?type=movie&id=10", false],
    ["/api/tmdb/details/other", true],
    ["/api/tmdb/explore/other", true],
    ["/api/export", true],
    ["/", true],
  ])("applies the proxy matcher to %s only when needed", (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(expected);
  });

  it("redirects unauthenticated requests on / to /login", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: sessionResponse,
      user: null,
    });

    const request = new NextRequest("http://localhost:3000/");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
  });

  it("redirects unauthenticated requests on nested protected routes to /login", async () => {
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: NextResponse.next(),
      user: null,
    });

    const request = new NextRequest("http://localhost:3000/watchlist");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
  });

  it("allows unauthenticated requests on /login to pass through", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: sessionResponse,
      user: null,
    });

    const request = new NextRequest("http://localhost:3000/login");
    const response = await proxy(request);

    expect(response).toBe(sessionResponse);
    expect(response.status).toBe(200);
  });

  it.each([
    "/_next/static/chunks/main.js",
    "/_next/image?url=%2Fposter.jpg&w=256&q=75",
    "/favicon.ico",
    "/robots.txt",
    "/api/health",
  ])(
    "passes through static/public path %s without redirecting",
    async (path) => {
      const request = new NextRequest(`http://localhost:3000${path}`);
      const response = await proxy(request);

      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(mockUpdateSession).not.toHaveBeenCalled();
    },
  );

  it("redirects authenticated users on /login to /", async () => {
    const sessionResponse = NextResponse.next();
    sessionResponse.cookies.set("sb-refresh", "updated");
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({ allowlisted: true }),
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/login");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/");
    expect(response.cookies.get("sb-refresh")?.value).toBe("updated");
  });

  it("passes authenticated requests on / through with the session response", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({ allowlisted: true }),
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/");
    const response = await proxy(request);

    expect(response).toBe(sessionResponse);
    expect(response.status).toBe(200);
  });

  it("signs out and redirects non-allowlisted authenticated user on / to /login with cookies forwarded", async () => {
    const sessionResponse = NextResponse.next();
    sessionResponse.cookies.set("sb-access-token", "");
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({ allowlisted: false, signOut }),
      response: sessionResponse,
      user: { id: "stranger-1", email: "stranger@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/");
    const response = await proxy(request);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
    expect(response.cookies.get("sb-access-token")?.value).toBe("");
  });

  it("signs out non-allowlisted authenticated user on /login without redirecting to /", async () => {
    const sessionResponse = NextResponse.next();
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({ allowlisted: false, signOut }),
      response: sessionResponse,
      user: { id: "stranger-1", email: "stranger@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/login");
    const response = await proxy(request);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(response).toBe(sessionResponse);
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("signs out and redirects to /login when allowlist lookup errors", async () => {
    const sessionResponse = NextResponse.next();
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({
        allowlisted: false,
        allowlistError: { message: "rls error" },
        signOut,
      }),
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/stats");
    const response = await proxy(request);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
  });

  it("allows unauthenticated requests on /forgot-password and /auth/callback through", async () => {
    const forgotSessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: forgotSessionResponse,
      user: null,
    });

    const forgotResponse = await proxy(
      new NextRequest("http://localhost:3000/forgot-password"),
    );
    expect(forgotResponse).toBe(forgotSessionResponse);
    expect(forgotResponse.status).toBe(200);

    vi.clearAllMocks();
    const callbackResponse = await proxy(
      new NextRequest("http://localhost:3000/auth/callback?code=abc"),
    );
    expect(callbackResponse.status).toBe(200);
    expect(mockUpdateSession).not.toHaveBeenCalled();
  });

  it("allows authenticated allowlisted users on /reset-password without redirecting", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: createSupabaseMock({ allowlisted: true }),
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const response = await proxy(
      new NextRequest("http://localhost:3000/reset-password"),
    );

    expect(response).toBe(sessionResponse);
    expect(response.status).toBe(200);
  });
});
