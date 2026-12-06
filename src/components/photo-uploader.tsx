"use client";

import * as React from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";

import { ImageCropDialog } from "@/components/image-crop-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DIARY_MEDIA_BUCKET,
  MAX_ENTRY_PHOTOS,
  buildDiaryStoragePath,
  resolvePhotoMimeType,
  validatePhotoBatch,
} from "@/lib/storage-shared";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface UploadedPhotoItem {
  storage_path: string;
  caption: string;
  previewUrl: string;
  fileName?: string;
}

export interface PhotoUploaderProps {
  mode: "poster" | "entry" | "avatar";
  maxFiles?: number;
  existingCount?: number;
  value: UploadedPhotoItem[];
  onChange: (items: UploadedPhotoItem[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
}

const ACCEPT_ATTRIBUTE = "image/*";

function createPreviewUrl(file: File): string {
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    return URL.createObjectURL(file);
  }
  return "";
}

function revokePreviewUrl(url: string): void {
  if (
    url.startsWith("blob:") &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    URL.revokeObjectURL(url);
  }
}

/**
 * Client-side uploader for private `diary-media` entry photos and manual movie
 * posters. Pre-validates file count, byte size, and MIME allowlist before
 * uploading directly to Supabase Storage.
 */
export function PhotoUploader({
  mode,
  maxFiles,
  existingCount = 0,
  value,
  onChange,
  onUploadingChange,
  disabled = false,
  label,
  description,
}: PhotoUploaderProps) {
  const inputId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const valueRef = React.useRef(value);
  React.useEffect(() => {
    valueRef.current = value;
  }, [value]);
  const [cropQueue, setCropQueue] = React.useState<File[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<{
    completed: number;
    total: number;
  } | null>(null);

  const effectiveMaxFiles =
    maxFiles ??
    (mode === "poster" || mode === "avatar" ? 1 : MAX_ENTRY_PHOTOS);
  const currentTotal = Math.max(0, existingCount) + value.length;
  const remainingSlots = Math.max(0, effectiveMaxFiles - currentTotal);
  const isUploading = progress !== null;

  const setUploadingState = React.useCallback(
    (nextProgress: { completed: number; total: number } | null) => {
      setProgress(nextProgress);
      onUploadingChange?.(nextProgress !== null);
    },
    [onUploadingChange],
  );

  const uploadConfirmedFile = async (file: File) => {
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("You must be signed in to upload photos.");
        return;
      }

      setUploadingState({ completed: 0, total: 1 });
      const contentType = resolvePhotoMimeType(file) ?? file.type;
      const storagePath = buildDiaryStoragePath(mode, user.id, contentType);

      const { error: uploadError } = await supabase.storage
        .from(DIARY_MEDIA_BUCKET)
        .upload(storagePath, file, {
          contentType,
          upsert: false,
        });

      if (uploadError) {
        setError(`Failed to upload "${file.name}": ${uploadError.message}`);
        return;
      }

      const uploadedItem: UploadedPhotoItem = {
        storage_path: storagePath,
        caption: "",
        previewUrl: createPreviewUrl(file),
        fileName: file.name,
      };

      setUploadingState({ completed: 1, total: 1 });
      const nextItems = [...valueRef.current, uploadedItem];
      valueRef.current = nextItems;
      onChange(nextItems);
    } catch (uploadException) {
      setError(
        uploadException instanceof Error
          ? uploadException.message
          : "Could not upload image right now.",
      );
    } finally {
      setUploadingState(null);
      setCropQueue((prev) => prev.slice(1));
    }
  };

  const handleFilesSelected = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    setError(null);

    const validation = validatePhotoBatch(
      fileList,
      currentTotal,
      effectiveMaxFiles,
    );

    if (!validation.valid) {
      setError(validation.error);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.value = "";
        }
      }, 0);
      return;
    }

    setCropQueue((prev) => [...prev, ...validation.files]);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }, 0);
  };

  const handleCropCancel = () => {
    setCropQueue((prev) => prev.slice(1));
  };

  const handleCaptionChange = (index: number, caption: string) => {
    const next = value.map((item, idx) =>
      idx === index ? { ...item, caption } : item,
    );
    onChange(next);
  };

  const handleRemove = async (index: number) => {
    const target = value[index];
    if (!target) {
      return;
    }

    revokePreviewUrl(target.previewUrl);
    onChange(value.filter((_, idx) => idx !== index));

    try {
      const supabase = createClient();
      await supabase.storage
        .from(DIARY_MEDIA_BUCKET)
        .remove([target.storage_path]);
    } catch {
      // Best-effort cleanup of unsaved uploaded objects.
    }
  };

  const defaultLabel =
    mode === "poster"
      ? "Upload poster image"
      : mode === "avatar"
        ? "Upload profile picture"
        : "Upload photos";
  const defaultDescription =
    mode === "poster"
      ? "Optional private poster image (JPEG, PNG, WebP, GIF, HEIC up to 10 MB)."
      : mode === "avatar"
        ? "Private profile photo (JPEG, PNG, WebP, GIF, HEIC up to 10 MB)."
        : `Add up to ${effectiveMaxFiles} private memories (JPEG, PNG, WebP, GIF, HEIC up to 10 MB each).`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Label htmlFor={inputId} className="text-sm font-medium">
            {label ?? defaultLabel}
          </Label>
          <p className="text-xs text-muted-foreground">
            {description ?? defaultDescription}
          </p>
        </div>

        {mode === "entry" ? (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {currentTotal} / {effectiveMaxFiles} used
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative inline-flex items-center">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            multiple={mode === "entry" && effectiveMaxFiles > 1}
            disabled={disabled || isUploading || remainingSlots === 0}
            onChange={handleFilesSelected}
            aria-label={label ?? defaultLabel}
            className={cn(
              "peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 file:cursor-pointer",
              (disabled || isUploading || remainingSlots === 0) &&
                "pointer-events-none cursor-not-allowed",
            )}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            tabIndex={-1}
            disabled={disabled || isUploading || remainingSlots === 0}
            onClick={() => inputRef.current?.click()}
            className="peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
          >
            {isUploading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>
                  Uploading {progress.completed} of {progress.total}...
                </span>
              </>
            ) : (
              <>
                <UploadCloud className="size-4" aria-hidden="true" />
                <span>
                  {mode === "poster"
                    ? value.length > 0
                      ? "Poster uploaded"
                      : "Choose poster"
                    : mode === "avatar"
                      ? value.length > 0
                        ? "Avatar uploaded"
                        : "Choose profile photo"
                      : remainingSlots === 0
                        ? "Photo limit reached"
                        : "Choose photos"}
                </span>
              </>
            )}
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </div>
      ) : null}

      {value.length > 0 ? (
        <ul
          className={
            mode === "poster" || mode === "avatar"
              ? "grid grid-cols-1 gap-3"
              : "grid gap-3 sm:grid-cols-2"
          }
        >
          {value.map((item, index) => (
            <li
              key={item.storage_path}
              className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3"
            >
              <div className="flex items-start gap-3">
                <div
                  className={
                    mode === "poster"
                      ? "relative h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
                      : mode === "avatar"
                        ? "relative size-16 shrink-0 overflow-hidden rounded-full border border-border bg-muted"
                        : "relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
                  }
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Renders local blob: previews without next/image hostname restrictions
                    <img
                      src={item.previewUrl}
                      alt={
                        item.caption ||
                        item.fileName ||
                        (mode === "poster"
                          ? "Uploaded poster preview"
                          : mode === "avatar"
                            ? "Uploaded avatar preview"
                            : `Uploaded photo ${index + 1}`)
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <ImagePlus className="size-5" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {item.fileName ??
                      (mode === "poster"
                        ? "Custom poster"
                        : `Photo ${index + 1}`)}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled || isUploading}
                    onClick={() => void handleRemove(index)}
                    aria-label={
                      mode === "poster"
                        ? "Remove poster"
                        : `Remove photo ${index + 1}`
                    }
                    className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                </div>
              </div>

              {mode === "entry" ? (
                <Input
                  type="text"
                  value={item.caption}
                  onChange={(event) =>
                    handleCaptionChange(index, event.target.value)
                  }
                  placeholder="Add a caption (optional)"
                  aria-label={`Caption for photo ${index + 1}`}
                  maxLength={300}
                  disabled={disabled}
                  className="h-8 text-xs"
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <ImageCropDialog
        file={cropQueue[0] ?? null}
        defaultAspect={
          mode === "avatar" ? "1:1" : mode === "poster" ? "2:3" : "free"
        }
        defaultMaxDimension={mode === "avatar" ? 512 : 1200}
        circularMask={mode === "avatar"}
        onConfirm={uploadConfirmedFile}
        onCancel={handleCropCancel}
      />
    </div>
  );
}
