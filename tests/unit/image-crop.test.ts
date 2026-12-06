import { describe, expect, it } from "vitest";

import {
  computeCropRect,
  computeResizedDimensions,
} from "@/lib/image-crop";

describe("image-crop geometry helpers", () => {
  it("computes centered 1:1 square crop inside a landscape image at 1x zoom", () => {
    const rect = computeCropRect(1600, 1000, {
      aspect: "1:1",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    });

    expect(rect).toEqual({
      sx: 300,
      sy: 0,
      sw: 1000,
      sh: 1000,
    });
  });

  it("computes 2:3 poster crop inside a square image and clamps pan offsets within bounds", () => {
    const rect = computeCropRect(900, 900, {
      aspect: "2:3",
      zoom: 2,
      offsetX: 5,
      offsetY: -5,
    });

    expect(rect.sw).toBe(300);
    expect(rect.sh).toBe(450);
    expect(rect.sx).toBe(600);
    expect(rect.sy).toBe(0);
    expect(rect.sx + rect.sw).toBeLessThanOrEqual(900);
    expect(rect.sy + rect.sh).toBeLessThanOrEqual(900);
  });

  it("preserves original aspect ratio when aspect is free", () => {
    const rect = computeCropRect(1200, 800, {
      aspect: "free",
      zoom: 2,
      offsetX: 0,
      offsetY: 0,
    });

    expect(rect).toEqual({
      sx: 300,
      sy: 200,
      sw: 600,
      sh: 400,
    });
  });

  it("resizes proportionally to maxDimension without upscaling smaller crops", () => {
    expect(computeResizedDimensions(1600, 1200, 800)).toEqual({
      width: 800,
      height: 600,
    });

    expect(computeResizedDimensions(600, 900, 800)).toEqual({
      width: 533,
      height: 800,
    });

    expect(computeResizedDimensions(400, 300, 800)).toEqual({
      width: 400,
      height: 300,
    });

    expect(computeResizedDimensions(1600, 1200, null)).toEqual({
      width: 1600,
      height: 1200,
    });
  });
});
