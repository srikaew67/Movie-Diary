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
 * Unauthenticated requests are redirected to `/login`; authenticated requests
 * to `/login` are redirected to `/`.
 */
export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (isPublicStaticPath(pathname)) {
    return NextResponse.next({ request });
  }

  const session = await updateSession(request);
  const { supabase, user } = session;
  const isLoginRoute = pathname === "/login" || pathname.startsWith("/login/");

  if (!user && !isLoginRoute) {
    return redirectWithCookies(new URL("/login", request.url), session.response);
  }

  if (user) {
    const allowlisted = await isUserAllowlisted(supabase);
    if (!allowlisted) {
      await supabase.auth.signOut();
      if (!isLoginRoute) {
        return redirectWithCookies(
          new URL("/login", request.url),
          session.response,
        );
      }
      return session.response;
    }

    if (isLoginRoute) {
      return redirectWithCookies(new URL("/", request.url), session.response);
    }
  }

  return session.response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
