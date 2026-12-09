import { NextResponse, type NextRequest } from "next/server";

import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import { updateSession } from "@/lib/supabase/middleware";

const STATIC_ASSET_REGEX = /\.(?:svg|png|jpg|jpeg|gif|webp|ico)$/i;

function isPublicStaticPath(pathname: string): boolean {
  if (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/api/health"
  ) {
    return true;
  }

  return STATIC_ASSET_REGEX.test(pathname);
}

function isAuthCallbackPath(pathname: string): boolean {
  return pathname === "/auth/callback";
}

function isPublicAuthPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/forgot-password/")
  );
}

function redirectWithCookies(
  target: URL,
  sourceResponse: NextResponse,
): NextResponse {
  const redirectResponse = NextResponse.redirect(target);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

/**
 * Refreshes the Supabase session and enforces authentication across routes.
 * Unauthenticated requests to protected routes are redirected to `/login`;
 * authenticated requests to `/login` or `/forgot-password` are redirected to `/`.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (isPublicStaticPath(pathname) || isAuthCallbackPath(pathname)) {
    return NextResponse.next({ request });
  }

  const session = await updateSession(request);
  const { supabase, user } = session;
  const isPublicAuthRoute = isPublicAuthPath(pathname);

  if (!user && !isPublicAuthRoute) {
    return redirectWithCookies(
      new URL("/login", request.url),
      session.response,
    );
  }

  if (user) {
    const allowlisted = await isUserAllowlisted(supabase);
    if (!allowlisted) {
      await supabase.auth.signOut();
      if (!isPublicAuthRoute) {
        return redirectWithCookies(
          new URL("/login", request.url),
          session.response,
        );
      }
      return session.response;
    }

    if (isPublicAuthRoute) {
      return redirectWithCookies(new URL("/", request.url), session.response);
    }
  }

  return session.response;
}

export const config = {
  matcher: [
    // The two TMDB Route Handlers authenticate and can refresh their own cookies.
    "/((?!api/tmdb/(?:search|explore)/?$|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
