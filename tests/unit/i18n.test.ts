import { describe, expect, it } from "vitest";

import { formatMonthYearLabel, formatWatchedDate } from "@/lib/date";
import { getDictionary, normalizeLocale } from "@/lib/i18n";

describe("i18n dictionary & date formatting", () => {
  it("normalizes supported locales safely and falls back to 'en'", () => {
    expect(normalizeLocale("th")).toBe("th");
    expect(normalizeLocale("TH")).toBe("th");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("provides matching non-empty dictionary sections for both en and th", () => {
    const en = getDictionary("en");
    const th = getDictionary("th");

    expect(en.nav.diary).toBe("Diary");
    expect(th.nav.diary).toBe("ไดอารี่");
    expect(en.settings.languageTitle).toBeTruthy();
    expect(th.settings.languageTitle).toBeTruthy();
    expect(th.entryDetail.synopsis).toBe("เรื่องย่อ");
  });

  it("formats watched date and month/year headers in both en and th without shifting days", () => {
    expect(formatWatchedDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatWatchedDate("2026-12-04", "th")).toBe("4 ธ.ค. 2026");
    expect(formatMonthYearLabel(2026, 12, "en")).toBe("December 2026");
    expect(formatMonthYearLabel(2026, 12, "th")).toBe("ธันวาคม 2026");
  });
});
