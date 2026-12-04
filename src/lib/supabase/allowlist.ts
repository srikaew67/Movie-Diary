import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Checks whether the currently authenticated Supabase session belongs to an
 * allowlisted user. Under `allowed_users_select` RLS, a row is returned only
 * when `is_allowed_user()` evaluates to true.
 */
export async function isUserAllowlisted(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("allowed_users")
    .select("email")
    .limit(1)
    .maybeSingle();

  return !error && Boolean(data);
}
