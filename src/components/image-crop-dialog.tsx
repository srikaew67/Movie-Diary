"use client";

import * as React from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crop, Loader2, RotateCcw, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { COPY } from "@/lib/copy";
import {
  computeCropRect,
  computeResizedDimensions,
  cropAndResizeImageFile,
  type CropAspectPreset,
} from "@/lib/image-crop";
import { cn } from "@/lib/utils";

export interface ImageCropDialogProps {
  file: File | null;
  defaultAspect?: CropAspectPreset;
  defaultMaxDimension?: number | null;
  circularMask?: boolean;
  onConfirm: (processedFile: File) => void;
  onCancel: () => void;
}

const ASPECT_OPTIONS: Array<{ value: CropAspectPreset; label: string }> = [
  { value: "1:1", label: "1:1" },
  { value: "2:3", label: "2:3" },
  { value: "4:3", label: "4:3" },
  { value: "16:9", label: "16:9" },
  { value: "free", label: "Original" },
];

const RESIZE_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: 512, label: "512px" },
  { value: 800, label: "800px" },
  { value: 1200, label: "1200px" },
  { value: 1600, label: "1600px" },
  { value: null, label: "Original size" },
];

/**
 * Interactive crop & resize modal shown before uploading an image to private storage.
 */
export function ImageCropDialog({
  file,
  ...props
}: ImageCropDialogProps) {
  if (!file) {
    return null;
  }

  return (
    <ImageCropDialogInner
      key={`${file.name}-${file.size}-${file.lastModified}`}
      file={file}
      {...props}
    />
  );
}

interface ImageCropDialogInnerProps
  extends Omit<ImageCropDialogProps, "file"> {
  file: File;
}

function ImageCropDialogInner({
  file,
  defaultAspect = "free",
  defaultMaxDimension = 1200,
  circularMask = false,
  onConfirm,
  onCancel,
}: ImageCropDialogInnerProps) {
  const [aspect, setAspect] = React.useState<CropAspectPreset>(defaultAspect);
  const [maxDimension, setMaxDimension] = React.useState<number | null>(
    defaultMaxDimension,
  );
  const [zoom, setZoom] = React.useState(1);
  const [offsetX, setOffsetX] = React.useState(0);
  const [offsetY, setOffsetY] = React.useState(0);
  const [previewUrl, setPreviewUrl] = React.useState<string>("");
  const [naturalSize, setNaturalSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);
  const [previewUnavailable, setPreviewUnavailable] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isApplying, setIsApplying] = React.useState(false);

  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const imageRef = React.useRef<HTMLImageElement | null>(null);
  const dragRef = React.useRef<{
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  React.useEffect(() => {
    let active = true;
    const nextUrl =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "";

    Promise.resolve().then(() => {
      if (active) {
        setPreviewUrl(nextUrl);
      }
    });

    return () => {
      active = false;
      if (
        nextUrl.startsWith("blob:") &&
        typeof URL !== "undefined" &&
        typeof URL.revokeObjectURL === "function"
      ) {
        URL.revokeObjectURL(nextUrl);
      }
    };
  }, [file]);

  const drawCanvasPreview = React.useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !naturalSize) {
      return;
    }

    const rect = computeCropRect(naturalSize.width, naturalSize.height, {
      aspect,
      zoom,
      offsetX,
      offsetY,
    });
    const previewDims = computeResizedDimensions(rect.sw, rect.sh, 360);
    canvas.width = previewDims.width;
    canvas.height = previewDims.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, previewDims.width, previewDims.height);
    ctx.drawImage(
      img,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      0,
      0,
      previewDims.width,
      previewDims.height,
    );
  }, [aspect, naturalSize, offsetX, offsetY, zoom]);

  React.useEffect(() => {
    drawCanvasPreview();
  }, [drawCanvasPreview]);

  const handleImageLoaded = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    imageRef.current = img;
    const width = img.naturalWidth || img.width || 1;
    const height = img.naturalHeight || img.height || 1;
    setNaturalSize({ width, height });
  };

  const outputSize = React.useMemo(() => {
    if (!naturalSize) {
      return null;
    }
    const rect = computeCropRect(naturalSize.width, naturalSize.height, {
      aspect,
      zoom,
      offsetX,
      offsetY,
    });
    return computeResizedDimensions(rect.sw, rect.sh, maxDimension);
  }, [aspect, maxDimension, naturalSize, offsetX, offsetY, zoom]);

  const moves = [
    ["ArrowLeft", ArrowLeft, COPY.crop.left, setOffsetX, -0.1],
    ["ArrowRight", ArrowRight, COPY.crop.right, setOffsetX, 0.1],
    ["ArrowUp", ArrowUp, COPY.crop.up, setOffsetY, -0.1],
    ["ArrowDown", ArrowDown, COPY.crop.down, setOffsetY, 0.1],
  ] as const;

  function moveCrop(key: string) {
    const move = moves.find(([arrow]) => arrow === key);
    if (!move) return;
    const [, , , setOffset, delta] = move;
    setOffset(value => Math.max(-1, Math.min(1, value + delta)));
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) {
      return;
    }
    const dx = (event.clientX - dragRef.current.startX) / 100;
    const dy = (event.clientY - dragRef.current.startY) / 100;
    setOffsetX(Math.min(1, Math.max(-1, dragRef.current.startOffsetX - dx)));
    setOffsetY(Math.min(1, Math.max(-1, dragRef.current.startOffsetY - dy)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApplyCrop = async () => {
    if (!file) {
      return;
    }

    setError(null);
    setIsApplying(true);
    try {
      const processed = await cropAndResizeImageFile(file, {
        aspect,
        zoom,
        offsetX,
        offsetY,
        maxDimension,
      });
      onConfirm(processed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not crop image. Try uploading original.",
      );
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isApplying) {
          onCancel();
        }
      }}
    >
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onFocusOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isApplying) {
            event.preventDefault();
          }
        }}
        className="max-h-[90dvh] overflow-y-auto bg-background p-6 sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-xl">
            <Crop className="size-5 text-primary" aria-hidden="true" />
            <span>{COPY.crop.title}</span>
          </DialogTitle>
          <DialogDescription>{COPY.crop.desc}</DialogDescription>
        </DialogHeader>

        {file ? (
          <div className="space-y-4">
            {/* Hidden source image used to decode dimensions and feed preview canvas */}
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Source preview"
                onLoad={handleImageLoaded}
                onError={() => setPreviewUnavailable(true)}
                className="sr-only"
              />
            ) : null}

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="flex min-h-56 touch-none cursor-grab items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/40 p-3 active:cursor-grabbing"
            >
              {naturalSize ? (
                <canvas
                  ref={canvasRef}
                  aria-label="Cropped image preview"
                  className={cn(
                    "max-h-64 max-w-full border border-border/80 bg-background shadow-xs",
                    circularMask ? "rounded-full" : "rounded-lg",
                  )}
                />
              ) : previewUnavailable ? (
                <p className="px-4 text-center text-xs text-muted-foreground">
                  Preview unavailable for this image format. Tap &ldquo;
                  {COPY.crop.uploadOriginal}&rdquo; to upload it directly.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Preparing preview for {file.name}...
                </p>
              )}
            </div>

            {naturalSize && (zoom > 1 || aspect !== "free") && (
              <div
                role="group"
                aria-label={COPY.crop.move}
                className="flex justify-center gap-2"
                onKeyDown={(event) => {
                  if (!moves.some(([key]) => key === event.key)) return;
                  event.preventDefault();
                  moveCrop(event.key);
                }}
              >
                {moves.map(([key, Icon, label]) => (
                  <Button key={key} type="button" variant="outline" size="icon"
                    className="size-11" aria-label={label} disabled={isApplying}
                    onClick={() => moveCrop(key)}>
                    <Icon aria-hidden="true" />
                  </Button>
                ))}
              </div>
            )}
            {outputSize ? (
              <p className="text-center text-xs text-muted-foreground tabular-nums">
                Output: {outputSize.width} × {outputSize.height} px
              </p>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">{COPY.crop.aspect}</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setZoom(1);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className="h-6 gap-1 px-2 text-xs text-muted-foreground"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ASPECT_OPTIONS.map((option) => (
                  <Button
                    key={option.value}
                    type="button"
                    size="xs"
                    className="min-h-11 min-w-11"
                    aria-pressed={aspect === option.value}
                    variant={aspect === option.value ? "default" : "outline"}
                    onClick={() => {
                      setAspect(option.value);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                  >
                    {option.value === "free"
                      ? COPY.crop.originalAspect
                      : option.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Label>{COPY.crop.zoom}</Label>
                <span className="font-medium tabular-nums">
                  {zoom.toFixed(1)}×
                </span>
              </div>
              <Slider
                min={1}
                max={3}
                step={0.1}
                value={[zoom]}
                onValueChange={(vals) => {
                  const next = vals[0];
                  if (typeof next === "number") {
                    setZoom(next);
                  }
                }}
                aria-label="Crop zoom"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium">{COPY.crop.maxSize}</Label>
              <div className="flex flex-wrap gap-1.5">
                {RESIZE_OPTIONS.map((option) => (
                  <Button
                    key={String(option.value)}
                    className="min-h-11"
                    aria-pressed={maxDimension === option.value}
                    type="button"
                    size="xs"
                    variant={
                      maxDimension === option.value ? "default" : "outline"
                    }
                    onClick={() => setMaxDimension(option.value)}
                  >
                    {option.value === null
                      ? COPY.crop.originalSize
                      : option.label}
                  </Button>
                ))}
              </div>
            </div>

            {error ? (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter className="mt-2 gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={isApplying}
            onClick={onCancel}
          >
            {COPY.entryForm.cancel}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isApplying || !file}
            onClick={() => {
              if (file) {
                onConfirm(file);
              }
            }}
          >
            {COPY.crop.uploadOriginal}
          </Button>
          <Button
            type="button"
            disabled={isApplying || !file}
            onClick={handleApplyCrop}
            className="gap-1.5"
          >
            {isApplying ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            <span>{COPY.crop.applyUpload}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
