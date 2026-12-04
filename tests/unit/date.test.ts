import { afterEach, describe, expect, it, vi } from "vitest";
import { formatWatchedDate, getTodayDateString } from "@/lib/date";

describe("formatWatchedDate", () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    vi.useRealTimers();
    if (originalTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTz;
    }
  });

  it("formats YYYY-MM-DD without shifting day across timezones", () => {
    expect(formatWatchedDate("2026-12-04")).toBe("Dec 4, 2026");

    process.env.TZ = "America/Los_Angeles";
    expect(formatWatchedDate("2026-12-04")).toBe("Dec 4, 2026");
    expect(formatWatchedDate("2026-01-01")).toBe("Jan 1, 2026");

    process.env.TZ = "Asia/Tokyo";
    expect(formatWatchedDate("2025-12-31")).toBe("Dec 31, 2025");
    expect(formatWatchedDate("2024-02-29")).toBe("Feb 29, 2024");
  });

  it("throws on invalid YYYY-MM-DD calendar dates", () => {
    expect(() => formatWatchedDate("2026-02-30")).toThrow();
    expect(() => formatWatchedDate("2026-13-01")).toThrow();
    expect(() => formatWatchedDate("not-a-date")).toThrow();
  });
});

describe("getTodayDateString", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns local YYYY-MM-DD without UTC rollover shift", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 23, 55, 0));
    expect(getTodayDateString()).toBe("2026-12-04");

    vi.setSystemTime(new Date(2026, 0, 5, 0, 5, 0));
    expect(getTodayDateString()).toBe("2026-01-05");
  });
});
