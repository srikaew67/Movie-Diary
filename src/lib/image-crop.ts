export type CropAspectPreset = "1:1" | "2:3" | "4:3" | "16:9" | "free";

export interface CropOptions {
  aspect: CropAspectPreset;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface ResizeDimensions {
  width: number;
  height: number;
}

const ASPECT_RATIOS: Record<Exclude<CropAspectPreset, "free">, number> = {
  "1:1": 1,
  "2:3": 2 / 3,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes source crop coordinates (`sx`, `sy`, `sw`, `sh`) clamped inside
 * `[0, naturalWidth]` x `[0, naturalHeight]` for a given aspect preset, zoom,
 * and normalized pan offsets (`-1..1`).
 */
export function computeCropRect(
  naturalWidth: number,
  naturalHeight: number,
  options: CropOptions,
): CropRect {
  const safeW = Math.max(1, Math.round(naturalWidth));
  const safeH = Math.max(1, Math.round(naturalHeight));
  const safeZoom = clamp(Number.isFinite(options.zoom) ? options.zoom : 1, 1, 4);
  const targetRatio =
    options.aspect === "free"
      ? safeW / safeH
      : ASPECT_RATIOS[options.aspect];

  let baseW: number;
  let baseH: number;
  if (safeW / safeH > targetRatio) {
    baseH = safeH;
    baseW = safeH * targetRatio;
  } else {
    baseW = safeW;
    baseH = safeW / targetRatio;
  }

  const sw = clamp(Math.round(baseW / safeZoom), 1, safeW);
  const sh = clamp(Math.round(baseH / safeZoom), 1, safeH);

  const slackX = (safeW - sw) / 2;
  const slackY = (safeH - sh) / 2;
  const ox = clamp(Number.isFinite(options.offsetX) ? options.offsetX : 0, -1, 1);
  const oy = clamp(Number.isFinite(options.offsetY) ? options.offsetY : 0, -1, 1);

  const sx = clamp(Math.round(slackX + ox * slackX), 0, safeW - sw);
  const sy = clamp(Math.round(slackY + oy * slackY), 0, safeH - sh);

  return { sx, sy, sw, sh };
}

/**
 * Scales cropped dimensions proportionally so neither edge exceeds
 * `maxDimension`, without upscaling smaller crops.
 */
export function computeResizedDimensions(
  cropWidth: number,
  cropHeight: number,
  maxDimension: number | null,
): ResizeDimensions {
  const safeW = Math.max(1, Math.round(cropWidth));
  const safeH = Math.max(1, Math.round(cropHeight));

  if (
    maxDimension === null ||
    !Number.isFinite(maxDimension) ||
    maxDimension <= 0
  ) {
    return { width: safeW, height: safeH };
  }

  const longest = Math.max(safeW, safeH);
  if (longest <= maxDimension) {
    return { width: safeW, height: safeH };
  }

  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function resolveCanvasOutputMime(inputMime: string): {
  mime: "image/png" | "image/webp" | "image/jpeg";
  extension: string;
} {
  const normalized = inputMime.trim().toLowerCase();
  if (normalized === "image/png") {
    return { mime: "image/png", extension: "png" };
  }
  if (normalized === "image/webp") {
    return { mime: "image/webp", extension: "webp" };
  }
  return { mime: "image/jpeg", extension: "jpg" };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image for cropping."));
    img.src = src;
  });
}

/**
 * Crops and resizes an image `File` on an offscreen HTML5 `<canvas>` and
 * returns a new `File` ready for upload.
 */
export async function cropAndResizeImageFile(
  file: File,
  options: CropOptions & { maxDimension: number | null; quality?: number },
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      throw new Error("Image has zero dimensions.");
    }

    const rect = computeCropRect(naturalWidth, naturalHeight, options);
    const { width, height } = computeResizedDimensions(
      rect.sw,
      rect.sh,
      options.maxDimension,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(
      img,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      0,
      0,
      width,
      height,
    );

    const { mime, extension } = resolveCanvasOutputMime(file.type);
    const quality = options.quality ?? 0.9;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Failed to export cropped image."));
          }
        },
        mime,
        quality,
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.${extension}`, {
      type: mime,
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
