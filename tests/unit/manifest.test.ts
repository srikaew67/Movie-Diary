// @vitest-environment node

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

describe("PWA manifest and icons", () => {
  it("exports the expected manifest metadata and icons", () => {
    const data = manifest();

    expect(data.name).toBe("Our Movie Diary");
    expect(data.short_name).toBe("Movie Diary");
    expect(data.description).toEqual(expect.any(String));
    expect(data.description!.length).toBeGreaterThan(10);
    expect(data.start_url).toBe("/");
    expect(data.display).toBe("standalone");
    expect(data.background_color).toBe("#FAF7F2");
    expect(data.theme_color).toBe("#A84B2F");

    expect(data.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
        }),
        expect.objectContaining({
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
        }),
        expect.objectContaining({
          src: "/icons/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
        }),
      ]),
    );
  });

  it.each([
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
    "public/icons/apple-touch-icon.png",
  ])("provides a valid non-empty PNG file at %s", (relativePath) => {
    const filePath = path.join(process.cwd(), relativePath);
    expect(existsSync(filePath)).toBe(true);

    const bytes = readFileSync(filePath);
    expect(bytes.length).toBeGreaterThan(100);
    expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  });

  it("provides a valid non-empty SVG icon at public/icons/icon.svg", () => {
    const filePath = path.join(process.cwd(), "public/icons/icon.svg");
    expect(existsSync(filePath)).toBe(true);

    const content = readFileSync(filePath, "utf8");
    expect(content).toContain("<svg");
    expect(content).toContain("</svg>");
  });
});
