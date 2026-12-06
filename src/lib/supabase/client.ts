import { createBrowserClient } from "@supabase/ssr";

import {
  parseBrowserCookies,
  serializeBrowserCookie,
  withSessionCookieOptions,
} from "@/lib/supabase/session-cookie";
import type { Database } from "@/types/database";

/**
 * Browser-side Supabase client (Client Components, event handlers, uploads).
 * Create it lazily in the browser; `createBrowserClient` reuses a single
 * singleton instance internally.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  return createBrowserClient<Database>(url, anonKey, {
    cookies:
      typeof document !== "undefined"
        ? {
            getAll() {
              return parseBrowserCookies(document.cookie);
            },
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value, options }) => {
                document.cookie = serializeBrowserCookie(
                  name,
                  value,
                  withSessionCookieOptions(options),
                );
              });
            },
          }
        : undefined,
  });
}
