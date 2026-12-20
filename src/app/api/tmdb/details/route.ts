import { formatTotalRuntime } from "@/lib/stats";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  privateApiJson,
  requireAllowlistedApiUser,
} from "@/lib/supabase/api-auth";
import { getExploreDetails, TmdbUnavailableError } from "@/lib/tmdb";

const query = z.object({
  id: z.coerce.number().int().positive(),
  type: z.enum(["movie", "tv"]),
});

export async function GET(request: Request) {
  const auth = await requireAllowlistedApiUser();
  if (auth instanceof NextResponse) return auth;
  const parsed = query.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success) return privateApiJson({ error: "Invalid title" }, 400);
  try {
    const { runtimeMin, ...details } = await getExploreDetails(
      parsed.data.id,
      parsed.data.type,
    );
    return privateApiJson({
      ...details,
      runtime: runtimeMin ? formatTotalRuntime(runtimeMin) : null,
    });
  } catch (error) {
    return privateApiJson(
      { error: "Could not load title details" },
      error instanceof TmdbUnavailableError ? 503 : 500,
    );
  }
}
