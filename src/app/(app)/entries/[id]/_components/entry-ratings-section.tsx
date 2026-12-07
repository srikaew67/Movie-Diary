import Link from "next/link";
import { Lock, MessageSquareQuote } from "lucide-react";

import { MyRatingForm } from "@/app/(app)/entries/[id]/my-rating-form";
import { ProfileAvatar } from "@/components/profile-avatar";
import { StarRatingDisplay } from "@/components/star-rating-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RATING_MAX } from "@/lib/config";
import { COPY } from "@/lib/copy";
import type { DiaryRatingView, EntryProfile } from "@/lib/entries";

export interface EntryRatingsSectionProps {
  entryId: string;
  blindRating: boolean;
  sharedNote: string | null;
  averageScore: number | null;
  scoreDifference: number | null;
  myName: string;
  partnerName: string;
  myProfile: EntryProfile | null;
  partnerProfile: EntryProfile | null;
  myRating: DiaryRatingView | null;
  partnerRating: DiaryRatingView | null;
  isPartnerHidden: boolean;
  hasBothVisibleRatings: boolean;
}

const VOICE_CARD_STYLES = {
  self: {
    ratingCard: "border-primary/30 bg-primary/5",
    dot: "bg-primary",
    scoreText: "text-primary",
    noteCard: "border-primary/20",
    fallbackColor: "#A84B2F",
  },
  partner: {
    ratingCard:
      "border-teal-700/25 bg-teal-700/5 dark:border-teal-400/25 dark:bg-teal-400/5",
    dot: "bg-teal-700 dark:bg-teal-400",
    scoreText: "text-teal-800 dark:text-teal-300",
    noteCard: "border-teal-700/20 dark:border-teal-400/20",
    fallbackColor: "#4A7C7C",
  },
} as const;

function formatAverage(score: number): string {
  return Number.isInteger(score)
    ? score.toFixed(1)
    : score.toFixed(2).replace(/0$/, "");
}

interface VoiceRatingCardProps {
  variant: "self" | "partner";
  name: string;
  profile: EntryProfile | null;
  rating: DiaryRatingView | null;
  isHidden: boolean;
  emptyText: string;
}

function VoiceRatingCard({
  variant,
  name,
  profile,
  rating,
  isHidden,
  emptyText,
}: VoiceRatingCardProps) {
  const styles = VOICE_CARD_STYLES[variant];
  const score = !isHidden ? rating?.score : null;

  return (
    <Card className={styles.ratingCard}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <ProfileAvatar
              name={name}
              avatarUrl={profile?.avatarSignedUrl}
              accentColor={profile?.accent_color}
              fallbackColor={styles.fallbackColor}
              size="sm"
            />
            <span>{name}</span>
          </span>
          <span
            aria-hidden="true"
            className={`inline-block size-2.5 rounded-full ${styles.dot}`}
          />
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isHidden ? (
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            <span>{COPY.entryDetail.hiddenUntilYouRate}</span>
          </div>
        ) : score !== null && score !== undefined ? (
          <div className="space-y-1.5">
            <p
              className={`font-heading text-3xl font-semibold tracking-tight tabular-nums ${styles.scoreText}`}
            >
              {score.toFixed(1)}{" "}
              <span className="text-base font-normal text-muted-foreground">
                / {RATING_MAX}
              </span>
            </p>
            <StarRatingDisplay score={score} size="sm" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        )}
      </CardContent>
    </Card>
  );
}

interface VoiceNoteCardProps {
  variant: "self" | "partner";
  name: string;
  profile: EntryProfile | null;
  note: string | null | undefined;
  isHidden: boolean;
  emptyText: string;
}

function VoiceNoteCard({
  variant,
  name,
  profile,
  note,
  isHidden,
  emptyText,
}: VoiceNoteCardProps) {
  const styles = VOICE_CARD_STYLES[variant];

  return (
    <Card className={styles.noteCard}>
      <CardHeader>
        <CardTitle className="inline-flex items-center gap-2 text-base">
          <ProfileAvatar
            name={name}
            avatarUrl={profile?.avatarSignedUrl}
            accentColor={profile?.accent_color}
            fallbackColor={styles.fallbackColor}
            size="sm"
          />
          <span>{COPY.entryDetail.othersNote(name)}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isHidden ? (
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            <span>{COPY.entryDetail.hiddenNotePrompt}</span>
          </p>
        ) : note ? (
          <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
            {note}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground italic">{emptyText}</p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Side-by-side rating comparison, inline self-rating form, two-voice notes, and shared memory.
 */
export function EntryRatingsSection({
  entryId,
  blindRating,
  sharedNote,
  averageScore,
  scoreDifference,
  myName,
  partnerName,
  myProfile,
  partnerProfile,
  myRating,
  partnerRating,
  isPartnerHidden,
  hasBothVisibleRatings,
}: EntryRatingsSectionProps) {
  return (
    <>
      <section aria-label="Ratings" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <VoiceRatingCard
            variant="self"
            name={myName}
            profile={myProfile}
            rating={myRating}
            isHidden={false}
            emptyText={COPY.entryDetail.notRatedYet}
          />

          <VoiceRatingCard
            variant="partner"
            name={partnerName}
            profile={partnerProfile}
            rating={partnerRating}
            isHidden={isPartnerHidden}
            emptyText={COPY.entryDetail.waitingForRating}
          />

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {COPY.entryDetail.together}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {hasBothVisibleRatings && averageScore !== null ? (
                <div className="space-y-1">
                  <p className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatAverage(averageScore)}{" "}
                    <span className="text-base font-normal text-muted-foreground">
                      {COPY.entryDetail.avg}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {scoreDifference === 0
                      ? COPY.entryDetail.exactAgreement
                      : `${scoreDifference?.toFixed(1)} ${COPY.entryDetail.ptDifference}`}
                  </p>
                </div>
              ) : isPartnerHidden ? (
                <p className="text-sm text-muted-foreground">
                  {COPY.entryDetail.rateToReveal}
                </p>
              ) : averageScore !== null ? (
                <div className="space-y-1">
                  <p className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatAverage(averageScore)}{" "}
                    <span className="text-base font-normal text-muted-foreground">
                      {COPY.entryDetail.soFar}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {COPY.entryDetail.waitingForSecondRating}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {COPY.entryDetail.noScoresYet}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <MyRatingForm
          key={myRating?.updated_at ?? "unrated"}
          entryId={entryId}
          initialScore={myRating?.score ?? null}
          initialNote={myRating?.note ?? null}
          hasExistingRating={myRating !== null}
          blindRatingActive={blindRating}
        />
      </section>

      <section
        aria-label="Individual notes"
        className="grid gap-4 md:grid-cols-2"
      >
        <VoiceNoteCard
          variant="self"
          name={myName}
          profile={myProfile}
          note={myRating?.note}
          isHidden={false}
          emptyText={COPY.entryDetail.noPersonalNoteAddedYet}
        />

        <VoiceNoteCard
          variant="partner"
          name={partnerName}
          profile={partnerProfile}
          note={partnerRating?.note}
          isHidden={isPartnerHidden}
          emptyText={COPY.entryDetail.noPersonalNoteYet}
        />
      </section>

      <Card className="border-dashed bg-card/80">
        <CardHeader>
          <CardTitle className="inline-flex items-center gap-2 text-base">
            <MessageSquareQuote
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>{COPY.entryDetail.sharedMemory}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sharedNote ? (
            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
              {sharedNote}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              {COPY.entryDetail.noSharedNote}{" "}
              <Link
                href={`/entries/${entryId}/edit`}
                className="font-medium text-primary underline underline-offset-4"
              >
                {COPY.entryDetail.addSharedMemory}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
