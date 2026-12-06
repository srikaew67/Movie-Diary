import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { withSessionCookieOptions } from "@/lib/supabase/session-cookie";
import type { Database } from "@/types/database";

/**
 * Server-side Supabase client for Server Components, Server Actions, and Route
 * Handlers. A new client must be created for every request.
 *
 * `cookies()` is async in Next.js 15+/16. Writing cookies from a Server
 * Component throws; `updateSession()` in middleware is responsible for
 * refreshing auth cookies in that case.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, withSessionCookieOptions(options));
          });
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Middleware refreshes the session and writes the updated cookies.
        }
      },
    },
  });
}
