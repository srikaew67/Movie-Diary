// @vitest-environment node

import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUpdateSession = vi.fn();

vi.mock("@/lib/supabase/middleware", () => ({
  updateSession: (...args: unknown[]) => mockUpdateSession(...args),
}));

import { middleware } from "@/middleware";

describe("auth route protection middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated requests on / to /login", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: sessionResponse,
      user: null,
    });

    const request = new NextRequest("http://localhost:3000/");
    const response = await middleware(request);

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
    const response = await middleware(request);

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
    const response = await middleware(request);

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
      const response = await middleware(request);

      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(mockUpdateSession).not.toHaveBeenCalled();
    },
  );

  it("redirects authenticated users on /login to /", async () => {
    const sessionResponse = NextResponse.next();
    sessionResponse.cookies.set("sb-refresh", "updated");
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/login");
    const response = await middleware(request);

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/");
    expect(response.cookies.get("sb-refresh")?.value).toBe("updated");
  });

  it("passes authenticated requests on / through with the session response", async () => {
    const sessionResponse = NextResponse.next();
    mockUpdateSession.mockResolvedValue({
      supabase: {},
      response: sessionResponse,
      user: { id: "user-1", email: "owner@moviediary.test" },
    });

    const request = new NextRequest("http://localhost:3000/");
    const response = await middleware(request);

    expect(response).toBe(sessionResponse);
    expect(response.status).toBe(200);
  });
});
