"use client";

import * as React from "react";
import Link from "next/link";
import { useEntryDiscard } from "@/components/entries/use-entry-discard";
import {
  ArrowLeft,
  ImageOff,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { updateEntryAction } from "@/app/(app)/entries/actions";
import { EntryMetadataFields } from "@/components/entries/entry-metadata-fields";
import type { UploadedPhotoItem } from "@/components/photo-uploader";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import type { DiaryEntryPhoto } from "@/lib/entries";
import { MAX_ENTRY_PHOTOS } from "@/lib/storage-shared";

export interface EditEntryFormProps {
  entryId: string;
  movieTitle: string;
  movieYear: number | null;
  initialWatchedOn: string;
  initialWatchedWhere: string | null;
  initialOccasion: string | null;
  initialSharedNote: string | null;
  initialBlindRating: boolean;
  initialPhotos?: DiaryEntryPhoto[];
}

/**
 * Form for editing diary entry metadata (`watched_on`, `watched_where`,
 * `occasion`, `shared_note`, `blind_rating`) and managing attached photos.
 */
export function EditEntryForm({
  entryId,
  movieTitle,
  movieYear,
  initialWatchedOn,
  initialWatchedWhere,
  initialOccasion,
  initialSharedNote,
  initialBlindRating,
  initialPhotos = [],
}: EditEntryFormProps) {
  const [watchedOn, setWatchedOn] = React.useState(initialWatchedOn);
  const [watchedWhere, setWatchedWhere] = React.useState(
    initialWatchedWhere ?? "",
  );
  const [occasion, setOccasion] = React.useState(initialOccasion ?? "");
  const [sharedNote, setSharedNote] = React.useState(initialSharedNote ?? "");
  const [blindRating, setBlindRating] = React.useState(initialBlindRating);
  const [removedPhotoIds, setRemovedPhotoIds] = React.useState<string[]>([]);
  const [newPhotos, setNewPhotos] = React.useState<UploadedPhotoItem[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const removedSet = React.useMemo(
    () => new Set(removedPhotoIds),
    [removedPhotoIds],
  );
  const activeExistingCount = initialPhotos.filter(
    (photo) => !removedSet.has(photo.id),
  ).length;

  const toggleRemoveExistingPhoto = (photoId: string) => {
    setRemovedPhotoIds((prev) =>
      prev.includes(photoId)
        ? prev.filter((id) => id !== photoId)
        : [...prev, photoId],
    );
  };

  const busy = isPending || isUploadingPhotos;
  const dirty = watchedOn !== initialWatchedOn ||
    watchedWhere !== (initialWatchedWhere ?? "") ||
    occasion !== (initialOccasion ?? "") ||
    sharedNote !== (initialSharedNote ?? "") ||
    blindRating !== initialBlindRating || removedPhotoIds.length > 0 || newPhotos.length > 0;
  const discard = useEntryDiscard(dirty, busy, newPhotos);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    discard.markSubmitted(newPhotos);
    setError(null);

    startTransition(async () => {
      const result = await updateEntryAction({
        entryId,
        watched_on: watchedOn,
        watched_where: watchedWhere,
        occasion,
        shared_note: sharedNote,
        blind_rating: blindRating,
        photos: newPhotos.map((photo) => ({
          storage_path: photo.storage_path,
          caption: photo.caption.trim() || null,
        })),
        removed_photo_ids: removedPhotoIds,
      });

      if (result?.error) {
        setError(result.error);
      }
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          onNavigate={discard.onNavigate} href={`/entries/${entryId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{COPY.entryDetail.backToDiary}</span>
        </Link>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
          {COPY.entryForm.editTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {movieTitle}
          {movieYear ? ` (${movieYear})` : ""}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <EntryMetadataFields
          idPrefix="edit-"
          detailsDescription={COPY.entryForm.editSubtitle}
          watchedOn={watchedOn}
          onWatchedOnChange={setWatchedOn}
          watchedWhere={watchedWhere}
          onWatchedWhereChange={setWatchedWhere}
          occasion={occasion}
          onOccasionChange={setOccasion}
          sharedNote={sharedNote}
          onSharedNoteChange={setSharedNote}
          sharedNoteRows={4}
          blindRating={blindRating}
          onBlindRatingChange={setBlindRating}
          photosTitle={COPY.entryDetail.memoriesAndPhotos}
          photos={newPhotos}
          onPhotosChange={setNewPhotos}
          onUploadingPhotosChange={setIsUploadingPhotos}
          disabled={isPending}
          existingPhotosCount={activeExistingCount}
          photoUploaderLabel="Add more photos"
          beforePhotoUploader={
            initialPhotos.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {initialPhotos.map((photo, index) => {
                  const isMarkedForRemoval = removedSet.has(photo.id);
                  const canUndo =
                    activeExistingCount + newPhotos.length < MAX_ENTRY_PHOTOS;
                  return (
                    <li
                      key={photo.id}
                      className={`flex items-start gap-3 rounded-xl border p-3 transition-opacity ${
                        isMarkedForRemoval
                          ? "border-destructive/40 bg-destructive/5 opacity-60"
                          : "border-border bg-muted/30"
                      }`}
                    >
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        {photo.signedUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- Private signed URL rendered directly
                          <img
                            src={photo.signedUrl}
                            alt={photo.caption || `Entry photo ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <ImageOff className="size-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="line-clamp-2 text-xs text-foreground">
                          {photo.caption || `Photo ${index + 1}`}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={
                            isPending || (isMarkedForRemoval && !canUndo)
                          }
                          onClick={() => toggleRemoveExistingPhoto(photo.id)}
                          className={`h-7 px-2 text-xs ${
                            isMarkedForRemoval
                              ? "text-foreground"
                              : "text-destructive hover:bg-destructive/10 hover:text-destructive"
                          }`}
                        >
                          {isMarkedForRemoval ? (
                            <>
                              <RotateCcw
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Undo remove</span>
                            </>
                          ) : (
                            <>
                              <Trash2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Remove</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null
          }
        />

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" asChild>
            <Link onNavigate={discard.onNavigate} href={`/entries/${entryId}`}>{COPY.entryForm.cancel}</Link>
          </Button>
          <Button
            type="submit"
            disabled={busy}
            className="min-w-36"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{COPY.entryForm.saving}</span>
              </>
            ) : (
              <span>{COPY.entryForm.saveChanges}</span>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
