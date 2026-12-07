import type { AuthUser as User, SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/**
 * Request-scoped Supabase server client memoized with `React.cache()`.
 * Multiple Server Component and helper calls in the same request share
 * a single server client instead of rebuilding cookie adapters.
 */
export const getRequestSupabaseClient = cache(
  async (): Promise<SupabaseClient<Database>> => createClient(),
);

async function fetchCurrentUser(
  supabase: SupabaseClient<Database>,
): Promise<User | null> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

const getCachedCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await getRequestSupabaseClient();
  return fetchCurrentUser(supabase);
});

/**
 * Returns the authenticated Supabase user for the current request.
 * When `client` is omitted, both client creation and `auth.getUser()` are
 * deduplicated per request via `React.cache()`. When an explicit `client` is
 * provided, `client.auth.getUser()` is called directly.
 */
export async function getCurrentUser(
  client?: SupabaseClient<Database>,
): Promise<User | null> {
  if (client) {
    return fetchCurrentUser(client);
  }
  return getCachedCurrentUser();
}
