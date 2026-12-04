"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  EyeOff,
  Loader2,
  MapPin,
  Sparkles,
} from "lucide-react";

import { updateEntryAction } from "@/app/entries/actions";
import { Button } from "@/components/ui/button";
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

export interface EditEntryFormProps {
  entryId: string;
  movieTitle: string;
  movieYear: number | null;
  initialWatchedOn: string;
  initialWatchedWhere: string | null;
  initialOccasion: string | null;
  initialSharedNote: string | null;
  initialBlindRating: boolean;
}

/**
 * Form for editing diary entry metadata (`watched_on`, `watched_where`,
 * `occasion`, `shared_note`, and `blind_rating`).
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
}: EditEntryFormProps) {
  const [watchedOn, setWatchedOn] = React.useState(initialWatchedOn);
  const [watchedWhere, setWatchedWhere] = React.useState(
    initialWatchedWhere ?? "",
  );
  const [occasion, setOccasion] = React.useState(initialOccasion ?? "");
  const [sharedNote, setSharedNote] = React.useState(initialSharedNote ?? "");
  const [blindRating, setBlindRating] = React.useState(initialBlindRating);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateEntryAction({
        entryId,
        watched_on: watchedOn,
        watched_where: watchedWhere,
        occasion,
        shared_note: sharedNote,
        blind_rating: blindRating,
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
          href={`/entries/${entryId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to entry</span>
        </Link>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
          Edit Entry
        </h1>
        <p className="text-sm text-muted-foreground">
          {movieTitle}
          {movieYear ? ` (${movieYear})` : ""}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Watching details</CardTitle>
            <CardDescription>
              Update when and where you watched it, the shared memory, or blind
              rating mode.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="edit-watched-on"
                  className="inline-flex items-center gap-1.5"
                >
                  <Calendar className="size-3.5" aria-hidden="true" />
                  <span>Watched on *</span>
                </Label>
                <Input
                  id="edit-watched-on"
                  name="watched_on"
                  type="date"
                  required
                  value={watchedOn}
                  onChange={(event) => setWatchedOn(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="edit-watched-where"
                  className="inline-flex items-center gap-1.5"
                >
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span>Where</span>
                </Label>
                <Input
                  id="edit-watched-where"
                  name="watched_where"
                  value={watchedWhere}
                  onChange={(event) => setWatchedWhere(event.target.value)}
                  placeholder="Living room, cinema..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="edit-occasion"
                className="inline-flex items-center gap-1.5"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>Occasion</span>
              </Label>
              <Input
                id="edit-occasion"
                name="occasion"
                value={occasion}
                onChange={(event) => setOccasion(event.target.value)}
                placeholder="Friday movie night, anniversary..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-shared-note">Shared memory</Label>
              <Textarea
                id="edit-shared-note"
                name="shared_note"
                rows={4}
                value={sharedNote}
                onChange={(event) => setSharedNote(event.target.value)}
                placeholder="Shared memories from watching together..."
              />
            </div>

            <label
              htmlFor="edit-blind-rating"
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/80 bg-muted/40 p-3.5 transition-colors hover:bg-muted/70"
            >
              <input
                id="edit-blind-rating"
                name="blind_rating"
                type="checkbox"
                checked={blindRating}
                onChange={(event) => setBlindRating(event.target.checked)}
                className="mt-1 size-4 accent-primary"
              />
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <EyeOff className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Blind rating</span>
                </span>
                <p className="text-xs text-muted-foreground">
                  Hide partner&apos;s score and note until both ratings are
                  submitted.
                </p>
              </div>
            </label>
          </CardContent>
        </Card>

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
            <Link href={`/entries/${entryId}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isPending} className="min-w-36">
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save changes</span>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
