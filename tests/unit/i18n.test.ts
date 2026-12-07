import { describe, expect, it } from "vitest";

import { formatMonthYearLabel, formatWatchedDate } from "@/lib/date";
import { getDictionary, normalizeLocale } from "@/lib/i18n";

describe("i18n dictionary & date formatting", () => {
  it("normalizes any locale input to 'en'", () => {
    expect(normalizeLocale("th")).toBe("en");
    expect(normalizeLocale("TH")).toBe("en");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("provides non-empty English dictionary sections", () => {
    const en = getDictionary("en");

    expect(en.nav.diary).toBe("Diary");
    expect(en.entryDetail.synopsis).toBe("Synopsis");
  });

  it("formats watched date and month/year headers in English without shifting days", () => {
    expect(formatWatchedDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatMonthYearLabel(2026, 12, "en")).toBe("December 2026");
  });
});
