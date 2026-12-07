import Link from "next/link";
import { Camera, ImageOff } from "lucide-react";

import { COPY } from "@/lib/copy";
import type { DiaryEntryPhoto } from "@/lib/entries";

export interface EntryPhotosGalleryProps {
  entryId: string;
  movieTitle: string;
  photos: DiaryEntryPhoto[];
}

/**
 * Private signed-URL photo gallery for an individual diary entry.
 */
export function EntryPhotosGallery({
  entryId,
  movieTitle,
  photos,
}: EntryPhotosGalleryProps) {
  if (photos.length === 0) {
    return null;
  }

  return (
    <section aria-label="Entry photos" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 font-heading text-xl font-semibold tracking-tight">
          <Camera className="size-5 text-primary" aria-hidden="true" />
          <span>{COPY.entryDetail.memoriesAndPhotos}</span>
        </h2>
        <Link
          href={`/entries/${entryId}/edit`}
          className="text-xs font-medium text-primary underline underline-offset-4"
        >
          {COPY.entryDetail.managePhotos}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo, index) => (
          <figure
            key={photo.id}
            className="overflow-hidden rounded-xl border border-border/90 bg-card shadow-xs"
          >
            <div className="relative aspect-[4/3] bg-muted">
              {photo.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- Renders short-lived private Supabase signed URLs
                <img
                  src={photo.signedUrl}
                  alt={photo.caption || `${movieTitle} memory ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ImageOff className="size-5" aria-hidden="true" />
                  <span>Image unavailable</span>
                </div>
              )}
            </div>
            {photo.caption ? (
              <figcaption className="border-t border-border/70 px-3.5 py-2.5 text-sm text-foreground">
                {photo.caption}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
    </section>
  );
}
