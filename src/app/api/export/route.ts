import { NextResponse } from "next/server";

import { getTodayDateString } from "@/lib/date";
import { entriesToCsv, getExportData } from "@/lib/export";
import { createClient } from "@/lib/supabase/server";

/**
 * Authenticated diary export endpoint (`GET /api/export?format=json|csv`).
 * Enforces blind-rating redaction so hidden partner ratings are never exported.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawFormat = searchParams.get("format");
  const format = rawFormat === null ? "json" : rawFormat.trim().toLowerCase();

  if (format !== "json" && format !== "csv") {
    return NextResponse.json(
      { error: "Invalid export format. Expected 'json' or 'csv'." },
      { status: 400 },
    );
  }

  try {
    const payload = await getExportData(supabase, user.id);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const filename = `movie-diary-export-${getTodayDateString()}.${format}`;
    const body =
      format === "csv"
        ? entriesToCsv(payload.entries)
        : JSON.stringify(payload, null, 2);
    const contentType =
      format === "csv"
        ? "text/csv; charset=utf-8"
        : "application/json; charset=utf-8";

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to export diary data.",
      },
      { status: 500 },
    );
  }
}
