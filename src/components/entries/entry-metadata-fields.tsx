"use client";

import * as React from "react";
import { Calendar, EyeOff, MapPin, Sparkles } from "lucide-react";

import {
  PhotoUploader,
  type UploadedPhotoItem,
} from "@/components/photo-uploader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COPY } from "@/lib/copy";
import { MAX_ENTRY_PHOTOS } from "@/lib/storage-shared";

export interface EntryMetadataFieldsProps {
  idPrefix?: string;
  detailsDescription?: string;
  dateError?: string;
  watchedOn: string;
  onWatchedOnChange: (value: string) => void;
  watchedWhere: string;
  onWatchedWhereChange: (value: string) => void;
  occasion: string;
  onOccasionChange: (value: string) => void;
  sharedNote: string;
  onSharedNoteChange: (value: string) => void;
  sharedNoteRows?: number;
  blindRating: boolean;
  onBlindRatingChange: (checked: boolean) => void;
  photosTitle: string;
  photos: UploadedPhotoItem[];
  onPhotosChange: (photos: UploadedPhotoItem[]) => void;
  onUploadingPhotosChange?: (uploading: boolean) => void;
  disabled?: boolean;
  existingPhotosCount?: number;
  photoUploaderLabel?: string;
  beforePhotoUploader?: React.ReactNode;
}

/**
 * Shared diary entry metadata fields (`watched_on`, `watched_where`,
 * `occasion`, `shared_note`, `blind_rating`) and photo upload section used by
 * both new-entry and edit-entry forms.
 */
export function EntryMetadataFields({
  idPrefix = "",
  detailsDescription,
  dateError,
  watchedOn,
  onWatchedOnChange,
  watchedWhere,
  onWatchedWhereChange,
  occasion,
  onOccasionChange,
  sharedNote,
  onSharedNoteChange,
  sharedNoteRows = 3,
  blindRating,
  onBlindRatingChange,
  photosTitle,
  photos,
  onPhotosChange,
  onUploadingPhotosChange,
  disabled = false,
  existingPhotosCount = 0,
  photoUploaderLabel,
  beforePhotoUploader,
}: EntryMetadataFieldsProps) {
  const watchedOnId = `${idPrefix}watched-on`;
  const watchedWhereId = `${idPrefix}watched-where`;
  const occasionId = `${idPrefix}occasion`;
  const sharedNoteId = `${idPrefix}shared-note`;
  const blindRatingId = `${idPrefix}blind-rating`;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {idPrefix
              ? COPY.entryForm.editDetailsTitle
              : COPY.entryForm.step3Title}
          </CardTitle>
          {detailsDescription && (
            <CardDescription>{detailsDescription}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor={watchedOnId}
                className="inline-flex items-center gap-1.5"
              >
                <Calendar className="size-3.5" aria-hidden="true" />
                <span>{COPY.entryForm.watchedOnLabel} *</span>
              </Label>
              <Input
                id={watchedOnId}
                name="watched_on"
                type="date"
                required
                aria-invalid={dateError ? true : undefined}
                aria-describedby={
                  dateError ? watchedOnId + "-error" : undefined
                }
                value={watchedOn}
                onChange={(event) => onWatchedOnChange(event.target.value)}
              />
              {dateError && (
                <p
                  role="alert"
                  id={watchedOnId + "-error"}
                  className="text-sm text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor={watchedWhereId}
                className="inline-flex items-center gap-1.5"
              >
                <MapPin className="size-3.5" aria-hidden="true" />
                <span>{COPY.entryForm.watchedWhereLabel}</span>
              </Label>
              <Input
                id={watchedWhereId}
                name="watched_where"
                maxLength={200}
                value={watchedWhere}
                onChange={(event) => onWatchedWhereChange(event.target.value)}
                placeholder={COPY.entryForm.watchedWherePlaceholder}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor={occasionId}
              className="inline-flex items-center gap-1.5"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>{COPY.entryForm.occasionLabel}</span>
            </Label>
            <Input
              id={occasionId}
              name="occasion"
              maxLength={200}
              value={occasion}
              onChange={(event) => onOccasionChange(event.target.value)}
              placeholder={COPY.entryForm.occasionPlaceholder}
            />
          </div>

          <label
            htmlFor={blindRatingId}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/80 bg-muted/40 p-3.5 transition-colors hover:bg-muted/70"
          >
            <input
              id={blindRatingId}
              name="blind_rating"
              type="checkbox"
              checked={blindRating}
              onChange={(event) => onBlindRatingChange(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <EyeOff className="size-3.5 text-primary" aria-hidden="true" />
                <span>{COPY.entryForm.blindRatingLabel}</span>
              </span>
              <p className="text-xs text-muted-foreground">
                {COPY.entryForm.blindRatingDesc}
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{photosTitle}</CardTitle>
          <CardDescription>{COPY.entryForm.step4Desc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={sharedNoteId}>
              {COPY.entryForm.sharedNoteLabel}
            </Label>
            <Textarea
              id={sharedNoteId}
              name="shared_note"
              maxLength={5000}
              rows={sharedNoteRows}
              value={sharedNote}
              onChange={(event) => onSharedNoteChange(event.target.value)}
              placeholder={COPY.entryForm.sharedNotePlaceholder}
            />
          </div>

          {beforePhotoUploader}

          <PhotoUploader
            mode="entry"
            maxFiles={MAX_ENTRY_PHOTOS}
            existingCount={existingPhotosCount}
            value={photos}
            onChange={onPhotosChange}
            onUploadingChange={onUploadingPhotosChange}
            disabled={disabled}
            label={photoUploaderLabel}
          />
        </CardContent>
      </Card>
    </>
  );
}
