// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockRevalidatePath = vi.fn();
const mockRevalidateTag = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => mockRevalidatePath(path),
  revalidateTag: (tag: string, profile?: string) =>
    mockRevalidateTag(tag, profile),
}));

import { GET } from "@/app/api/export/route";
import { updateProfileAction } from "@/app/(app)/settings/actions";
import { getTodayDateString } from "@/lib/date";
import type { RawEntryRecord } from "@/lib/entries";
import {
  buildExportPayload,
  entriesToCsv,
  escapeCsvCell,
  getExportData,
} from "@/lib/export";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";
const MOVIE_ID_1 = "33333333-3333-4333-8333-333333333333";
const MOVIE_ID_2 = "44444444-4444-4444-8444-444444444444";
const ENTRY_ID_1 = "55555555-5555-4555-8555-555555555555";
const ENTRY_ID_2 = "66666666-6666-4666-8666-666666666666";
const WATCHLIST_ID = "77777777-7777-4777-8777-777777777777";

function makeRawEntries(): RawEntryRecord[] {
  return [
    {
      id: ENTRY_ID_1,
      movie_id: MOVIE_ID_1,
      watched_on: "2026-11-20",
      watched_where: "Alamo Drafthouse, Austin",
      occasion: 'Date night "special"',
      shared_note: "First line\nSecond line\r\nThird line",
      blind_rating: true,
      created_by: PARTNER_ID,
      created_at: "2026-11-20T22:00:00.000Z",
      updated_at: "2026-11-20T22:00:00.000Z",
      movie: {
        id: MOVIE_ID_1,
        tmdb_id: 157336,
        title: "Interstellar, Part I",
        original_title: null,
        year: 2014,
        runtime_min: 169,
        genres: ["Adventure", "Drama", "Sci-Fi"],
        overview: "Space travel",
        poster_path: "/poster.jpg",
        poster_storage_path: null,
        created_at: "2026-11-20T22:00:00.000Z",
      },
      ratings: [
        {
          id: "rating-partner-1",
          entry_id: ENTRY_ID_1,
          user_id: PARTNER_ID,
          score: 9.5,
          note: "Secret partner note that must be hidden",
          updated_at: "2026-11-20T22:10:00.000Z",
          profile: {
            id: PARTNER_ID,
            display_name: "Partner",
            avatar_url: null,
            accent_color: "#4A7C7C",
          },
        },
      ],
      entry_photos: [
        {
          id: "photo-1",
          entry_id: ENTRY_ID_1,
          storage_path: "entries/e1/ticket.jpg",
          caption: "Ticket stubs",
          created_at: "2026-11-20T22:15:00.000Z",
        },
      ],
    },
    {
      id: ENTRY_ID_2,
      movie_id: MOVIE_ID_2,
      watched_on: "2026-11-10",
      watched_where: "Home",
      occasion: null,
      shared_note: null,
      blind_rating: false,
      created_by: OWNER_ID,
      created_at: "2026-11-10T21:00:00.000Z",
      updated_at: "2026-11-10T21:00:00.000Z",
      movie: {
        id: MOVIE_ID_2,
        tmdb_id: 129,
        title: "Zero Dark Thirty",
        original_title: null,
        year: 2012,
        runtime_min: 157,
        genres: ["Drama"],
        overview: null,
        poster_path: null,
        poster_storage_path: null,
        created_at: "2026-11-10T21:00:00.000Z",
      },
      ratings: [
        {
          id: "rating-owner-2",
          entry_id: ENTRY_ID_2,
          user_id: OWNER_ID,
          score: 0,
          note: "Not for me",
          updated_at: "2026-11-10T21:05:00.000Z",
          profile: {
            id: OWNER_ID,
            display_name: "Owner",
            avatar_url: null,
            accent_color: "#A84B2F",
          },
        },
        {
          id: "rating-partner-2",
          entry_id: ENTRY_ID_2,
          user_id: PARTNER_ID,
          score: 8,
          note: 'Loved "the tension"',
          updated_at: "2026-11-10T21:06:00.000Z",
          profile: {
            id: PARTNER_ID,
            display_name: "Partner",
            avatar_url: null,
            accent_color: "#4A7C7C",
          },
        },
      ],
      entry_photos: [],
    },
  ];
}

function makeRawWatchlist() {
  return [
    {
      id: WATCHLIST_ID,
      movie_id: MOVIE_ID_2,
      added_by: PARTNER_ID,
      note: "Rewatch queue",
      watched_entry_id: null as string | null,
      created_at: "2026-11-01T18:00:00.000Z",
      movie: {
        id: MOVIE_ID_2,
        tmdb_id: 129,
        title: "Zero Dark Thirty",
        original_title: null,
        year: 2012,
        runtime_min: 157,
        genres: ["Drama"],
        overview: null,
        poster_path: null,
        poster_storage_path: null,
        created_at: "2026-11-10T21:00:00.000Z",
      },
      profile: {
        id: PARTNER_ID,
        display_name: "Partner",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    },
  ];
}

function mockPagedQuery<Row extends { id: string; created_at: string }>(
  rows: Row[],
  failAfterFirstPage = false,
  rowCap = 1000,
) {
  const order: string[] = [];
  let cursor: string | undefined;
  let limit = rowCap;
  const value = (row: Row, field: string) => String(row[field as keyof Row]);
  return {
    order(field: string) {
      order.push(field);
      return this;
    },
    limit(count: number) {
      limit = Math.min(count, rowCap);
      return this;
    },
    or(filter: string) {
      cursor = filter;
      return this;
    },
    then(
      resolve: (result: {
        data: Row[];
        error: { message: string } | null;
      }) => void,
    ) {
      if (cursor && failAfterFirstPage) {
        resolve({ data: [], error: { message: "Next page failed" } });
        return;
      }

      const conditions = cursor?.split(/,(?![^()]*\))/);
      const data = rows
        .filter(
          (row) =>
            !conditions ||
            conditions.some((condition) =>
              condition
                .replace(/^and\(|\)$/g, "")
                .split(",")
                .every((predicate) => {
                  const [, field, op, operand] =
                    /^(\w+)\.(lt|eq)\."([^"]+)"$/.exec(predicate)!;
                  return op === "lt"
                    ? value(row, field) < operand
                    : value(row, field) === operand;
                }),
            ),
        )
        .sort((a, b) =>
          order.reduce(
            (result, field) =>
              result || value(b, field).localeCompare(value(a, field)),
            0,
          ),
        );
      resolve({ data: data.slice(0, limit), error: null });
    },
  };
}

function createExportMockSupabase(options?: {
  user?: { id: string; email?: string } | null;
  allowlisted?: boolean;
  rawEntries?: RawEntryRecord[];
  rawWatchlist?: ReturnType<typeof makeRawWatchlist>[number][];
  failEntryPage?: boolean;
  rowCap?: number;
}) {
  const user =
    options && "user" in options
      ? options.user
      : { id: OWNER_ID, email: "owner@moviediary.test" };
  const allowlisted = options?.allowlisted ?? true;
  const rawEntries = options?.rawEntries ?? makeRawEntries();
  const rawWatchlist = options?.rawWatchlist ?? makeRawWatchlist();

  const entriesSelect = vi.fn(() =>
    mockPagedQuery(rawEntries, options?.failEntryPage, options?.rowCap),
  );
  const watchlistSelect = vi.fn(() =>
    mockPagedQuery(rawWatchlist, false, options?.rowCap),
  );

  const allowlistMaybeSingle = vi.fn().mockResolvedValue({
    data: allowlisted
      ? { email: user?.email ?? "owner@moviediary.test" }
      : null,
    error: null,
  });
  const allowlistLimit = vi.fn(() => ({ maybeSingle: allowlistMaybeSingle }));
  const allowlistSelect = vi.fn(() => ({ limit: allowlistLimit }));

  const from = vi.fn((table: string) => {
    if (table === "allowed_users") {
      return { select: allowlistSelect };
    }
    if (table === "entries") {
      return { select: entriesSelect };
    }
    if (table === "watchlist") {
      return { select: watchlistSelect };
    }
    throw new Error(`Unexpected table query: ${table}`);
  });

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user },
        error: user ? null : { message: "Not authenticated" },
      }),
    },
    from,
  };
}

describe("CSV escaping and entriesToCsv", () => {
  it("escapes RFC 4180 cells for commas, quotes, newlines, null/undefined, and numeric 0", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(0)).toBe("0");
    expect(escapeCsvCell(false)).toBe("false");
    expect(escapeCsvCell("plain text")).toBe("plain text");
    expect(escapeCsvCell("Alamo, Austin")).toBe('"Alamo, Austin"');
    expect(escapeCsvCell('She said "wow"')).toBe('"She said ""wow"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell("line1\r\nline2")).toBe('"line1\r\nline2"');
  });

  it("serializes DiaryEntry rows to RFC 4180 CSV preserving numeric 0 and escaping special characters", async () => {
    const supabase = createExportMockSupabase();
    const payload = await getExportData(supabase as never);

    expect(payload).not.toBeNull();
    const csv = entriesToCsv(payload!.entries);

    expect(csv).toContain('"Interstellar, Part I"');
    expect(csv).toContain('"Alamo Drafthouse, Austin"');
    expect(csv).toContain('"Date night ""special"""');
    expect(csv).toContain('"First line\nSecond line\r\nThird line"');
    expect(csv).toContain('"Loved ""the tension"""');
    // Numeric 0 score must appear as 0, not empty string
    expect(csv).toContain(",0,Not for me,");
    // Blind partner score/note must NOT leak into CSV
    expect(csv).not.toContain("9.5");
    expect(csv).not.toContain("Secret partner note");
  });

  it("returns header row when entriesToCsv receives an empty array and exposes partner score once current user rates", async () => {
    const headerOnly = entriesToCsv([]);
    expect(headerOnly.split("\r\n")).toHaveLength(1);
    expect(headerOnly).toContain("entry_id,watched_on,title");

    const entries = makeRawEntries();
    entries[0]!.ratings!.push({
      id: "rating-owner-1",
      entry_id: ENTRY_ID_1,
      user_id: OWNER_ID,
      score: 9,
      note: "My own rating unlocked it",
      updated_at: "2026-11-20T23:00:00.000Z",
      profile: {
        id: OWNER_ID,
        display_name: "Owner",
        avatar_url: null,
        accent_color: "#A84B2F",
      },
    });
    const supabase = createExportMockSupabase({ rawEntries: entries });
    const payload = await getExportData(supabase as never);
    const csv = entriesToCsv(payload!.entries);

    expect(csv).toContain("9.5");
    expect(csv).toContain("Secret partner note that must be hidden");
  });
});

describe("JSON export shape and blind-rating redaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("buildExportPayload returns { exportedAt, entries, watchlist } shape", () => {
    const payload = buildExportPayload({
      entries: [],
      watchlist: [],
      exportedAt: "2026-12-04T12:00:00.000Z",
    });

    expect(payload).toEqual({
      exportedAt: "2026-12-04T12:00:00.000Z",
      entries: [],
      watchlist: [],
    });
  });

  it("getExportData returns null when unauthenticated", async () => {
    const supabase = createExportMockSupabase({ user: null });
    const result = await getExportData(supabase as never);
    expect(result).toBeNull();
  });

  it("getExportData redacts hidden partner ratings before returning JSON payload", async () => {
    const supabase = createExportMockSupabase();
    const payload = await getExportData(supabase as never);

    expect(payload).not.toBeNull();
    expect(typeof payload!.exportedAt).toBe("string");
    expect(payload!.entries).toHaveLength(2);
    expect(payload!.watchlist).toHaveLength(1);

    const blindEntry = payload!.entries.find((e) => e.id === ENTRY_ID_1);
    expect(blindEntry).toBeDefined();
    expect(blindEntry!.partnerRating?.isHidden).toBe(true);
    expect(blindEntry!.partnerRating?.score).toBeNull();
    expect(blindEntry!.partnerRating?.note).toBeNull();
    expect(blindEntry!.averageScore).toBeNull();

    const serializedData = JSON.stringify({
      entries: payload!.entries,
      watchlist: payload!.watchlist,
    });
    expect(serializedData).not.toContain("Secret partner note");
    expect(serializedData).not.toContain("9.5");
  });
});

describe("GET /api/export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when user is not authenticated", async () => {
    const supabase = createExportMockSupabase({ user: null });
    mockCreateClient.mockResolvedValue(supabase);

    const response = await GET(
      new Request("http://localhost/api/export?format=json"),
    );
    expect(response.status).toBe(401);
  });

  it("returns 403 when user is not allowlisted", async () => {
    const supabase = createExportMockSupabase({ allowlisted: false });
    mockCreateClient.mockResolvedValue(supabase);

    const response = await GET(
      new Request("http://localhost/api/export?format=json"),
    );
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Access restricted to allowlisted users.",
    });
  });

  it("returns 400 when format query parameter is invalid", async () => {
    const supabase = createExportMockSupabase();
    mockCreateClient.mockResolvedValue(supabase);

    const xmlResponse = await GET(
      new Request("http://localhost/api/export?format=xml"),
    );
    expect(xmlResponse.status).toBe(400);

    const emptyResponse = await GET(
      new Request("http://localhost/api/export?format="),
    );
    expect(emptyResponse.status).toBe(400);
  });

  it("defaults to json when format query parameter is omitted", async () => {
    const supabase = createExportMockSupabase();
    mockCreateClient.mockResolvedValue(supabase);

    const response = await GET(new Request("http://localhost/api/export"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8",
    );
  });

  it("returns 200 JSON export with attachment headers and redacted blind ratings", async () => {
    const supabase = createExportMockSupabase();
    mockCreateClient.mockResolvedValue(supabase);

    const response = await GET(
      new Request("http://localhost/api/export?format=json"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="movie-diary-export-${getTodayDateString()}.json"`,
    );

    const bodyText = await response.text();
    const parsed = JSON.parse(bodyText);
    expect(parsed).toHaveProperty("exportedAt");
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.watchlist).toHaveLength(1);

    const serializedData = JSON.stringify({
      entries: parsed.entries,
      watchlist: parsed.watchlist,
    });
    expect(serializedData).not.toContain("Secret partner note");
    expect(serializedData).not.toContain("9.5");
  });

  it("returns 200 CSV export with attachment headers and redacted blind ratings", async () => {
    const supabase = createExportMockSupabase();
    mockCreateClient.mockResolvedValue(supabase);

    const response = await GET(
      new Request("http://localhost/api/export?format=csv"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="movie-diary-export-${getTodayDateString()}.csv"`,
    );

    const csvText = await response.text();
    expect(csvText).toContain('"Interstellar, Part I"');
    expect(csvText).not.toContain("Secret partner note");
    expect(csvText).not.toContain("9.5");
  });

  it("exports all rows across the API cap with stable ordering and later-page redaction", async () => {
    const [blindEntry, visibleEntry] = makeRawEntries();
    const [watchlistItem] = makeRawWatchlist();
    const ids = Array.from(
      { length: 1001 },
      (_, index) =>
        `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    );
    const rawEntries = ids.map((id, index) => ({
      ...(index ? visibleEntry : blindEntry),
      id,
      watched_on: index >= 800 ? "2026-11-20" : "2026-11-10",
      created_at:
        index >= 400 ? "2026-11-10T21:00:00.000Z" : "2026-11-10T20:00:00.000Z",
      movie: visibleEntry.movie,
      shared_note: null,
      ratings: index
        ? []
        : (blindEntry.ratings ?? []).map((rating) => ({ ...rating, entry_id: id })),
    }));
    const rawWatchlist = ids.map((id, index) => ({
      ...watchlistItem,
      id,
      watched_entry_id: index ? null : ids[0],
    }));
    mockCreateClient.mockResolvedValue(
      createExportMockSupabase({ rawEntries, rawWatchlist }),
    );

    const expectedOrder = ids.toReversed();
    const json = await GET(
      new Request("http://localhost/api/export?format=json"),
    );
    expect(json.status).toBe(200);
    const payload = await json.json();
    expect(payload.entries.map((entry: { id: string }) => entry.id)).toEqual(
      expectedOrder,
    );
    expect(payload.watchlist.map((item: { id: string }) => item.id)).toEqual(
      expectedOrder,
    );
    expect(payload.watchlist.at(-1).watched_entry_id).toBe(ids[0]);
    expect(payload.entries.at(-1).partnerRating).toMatchObject({
      isHidden: true,
      score: null,
      note: null,
    });
    expect(JSON.stringify(payload.entries.at(-1))).not.toContain(
      "Secret partner note",
    );

    mockCreateClient.mockResolvedValue(
      createExportMockSupabase({ rawEntries, rawWatchlist, rowCap: 137 }),
    );
    const csv = await GET(
      new Request("http://localhost/api/export?format=csv"),
    );
    expect(csv.status).toBe(200);
    const body = await csv.text();
    const [header, ...lines] = body.split("\r\n");
    expect(header).toBe(entriesToCsv([]));
    expect(lines.map((line) => line.split(",")[0])).toEqual(expectedOrder);
    expect(body).not.toContain("Secret partner note");
  });

  it("rejects an export when a later entry page fails", async () => {
    mockCreateClient.mockResolvedValue(
      createExportMockSupabase({ failEntryPage: true, rowCap: 1 }),
    );

    const response = await GET(
      new Request("http://localhost/api/export?format=json"),
    );
    expect(response.status).toBe(500);
    expect(response.headers.has("Content-Disposition")).toBe(false);
  });
});

describe("updateProfileAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns error when unauthenticated", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { message: "Not authenticated" },
        }),
      },
    });

    const result = await updateProfileAction({
      display_name: "Cinema Lover",
      accent_color: "#A84B2F",
    });

    expect(result.error).toBeTruthy();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("validates display_name (1..60 trimmed chars) and accent_color (#RRGGBB)", async () => {
    const from = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from,
    });

    const emptyName = await updateProfileAction({
      display_name: "   ",
      accent_color: "#A84B2F",
    });
    expect(emptyName.error).toBeTruthy();

    const longName = await updateProfileAction({
      display_name: "a".repeat(61),
      accent_color: "#A84B2F",
    });
    expect(longName.error).toBeTruthy();

    const badColor = await updateProfileAction({
      display_name: "Alex",
      accent_color: "#GGG123",
    });
    expect(badColor.error).toBeTruthy();

    const shortColor = await updateProfileAction({
      display_name: "Alex",
      accent_color: "#FFF",
    });
    expect(shortColor.error).toBeTruthy();

    expect(from).not.toHaveBeenCalled();
  });

  it("updates current user's profile scoped by user.id and revalidates dependent paths", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ update }));

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from,
    });

    const result = await updateProfileAction({
      display_name: "  Alex Mercer  ",
      accent_color: "#4A7C7C",
    });

    expect(result).toEqual({ error: null, success: true });
    expect(from).toHaveBeenCalledWith("profiles");
    expect(update).toHaveBeenCalledWith({
      display_name: "Alex Mercer",
      accent_color: "#4A7C7C",
    });
    expect(eq).toHaveBeenCalledWith("id", OWNER_ID);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/settings");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/stats");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");
  });

  it("rejects unsafe avatar_url paths before touching the database", async () => {
    const from = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from,
    });

    const externalUrl = await updateProfileAction({
      display_name: "Alex",
      accent_color: "#A84B2F",
      avatar_url: "https://evil.example.com/avatar.png",
    });
    expect(externalUrl.error).toMatch(/invalid avatar/i);

    const traversal = await updateProfileAction({
      display_name: "Alex",
      accent_color: "#A84B2F",
      avatar_url: "../secret/avatar.png",
    });
    expect(traversal.error).toMatch(/invalid avatar/i);
    expect(from).not.toHaveBeenCalled();
  });

  it("saves valid avatar_url and removes the replaced avatar from diary-media", async () => {
    const oldPath = `${OWNER_ID}/avatars/old.png`;
    const newPath = `${OWNER_ID}/avatars/new.webp`;
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { avatar_url: oldPath },
      error: null,
    });
    const selectEq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq: selectEq }));
    const updateEq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq: updateEq }));
    const remove = vi.fn().mockResolvedValue({ error: null });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => ({ select, update })),
      storage: { from: vi.fn(() => ({ remove })) },
    });

    const result = await updateProfileAction({
      display_name: "Alex",
      accent_color: "#4A7C7C",
      avatar_url: newPath,
    });

    expect(result).toEqual({ error: null, success: true });
    expect(update).toHaveBeenCalledWith({
      display_name: "Alex",
      accent_color: "#4A7C7C",
      avatar_url: newPath,
    });
    expect(remove).toHaveBeenCalledWith([oldPath]);
  });
});
