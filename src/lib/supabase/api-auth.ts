import type { AuthUser as User, SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";

export type AllowlistedApiUser = {
  supabase: SupabaseClient<Database>;
  user: User;
};

export function privateApiJson<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * Authenticates and verifies allowlist membership for API route handlers.
 * Returns `{ supabase, user }` on success, or a `401`/`403` JSON `NextResponse` on failure.
 */
export async function requireAllowlistedApiUser(
  client?: SupabaseClient<Database>,
): Promise<AllowlistedApiUser | NextResponse> {
  const supabase = client ?? (await getRequestSupabaseClient());
  const user = await getCurrentUser(supabase);

  if (!user) {
    return privateApiJson({ error: "Unauthorized" }, 401);
  }

  const allowlisted = await isUserAllowlisted(supabase);
  if (!allowlisted) {
    return privateApiJson(
      { error: "Access restricted to allowlisted users." },
      403,
    );
  }

  return { supabase, user };
}
