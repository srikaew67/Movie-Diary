import type {
  DiaryEntry,
  DiaryEntryPhoto,
  DiaryRatingView,
  RawEntryRecord,
} from "./types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * Projects a raw entry row for `currentUserId` and enforces blind-rating protection:
 * when `entry.blind_rating === true` and `currentUserId` has not submitted a rating row,
 * partner `score` and `note` are redacted to `null` with `isHidden: true`.
 */
export function redactBlindPartnerRating(
  entry: RawEntryRecord,
  currentUserId: string,
): DiaryEntry {
  const movie = unwrapSingle(entry.movie) ?? unwrapSingle(entry.movies);
  if (!movie) {
    throw new Error(`Entry ${entry.id} is missing joined movie metadata`);
  }

  const rawRatings = Array.isArray(entry.ratings) ? entry.ratings : [];
  const hasCurrentUserRated = rawRatings.some(
    (rating) => rating.user_id === currentUserId,
  );
  const shouldRedactPartner =
    entry.blind_rating === true && !hasCurrentUserRated;

  const projectedRatings: DiaryRatingView[] = rawRatings.map((rating) => {
    const isMine = rating.user_id === currentUserId;
    const isHidden = !isMine && shouldRedactPartner;
    const profile =
      unwrapSingle(rating.profile) ?? unwrapSingle(rating.profiles);

    return {
      id: rating.id,
      entry_id: rating.entry_id,
      user_id: rating.user_id,
      score: isHidden ? null : Number(rating.score),
      note: isHidden ? null : rating.note,
      updated_at: rating.updated_at,
      profile,
      isHidden,
    };
  });

  const myRating =
    projectedRatings.find((rating) => rating.user_id === currentUserId) ?? null;
  const partnerRating =
    projectedRatings.find((rating) => rating.user_id !== currentUserId) ?? null;

  const visibleScores = projectedRatings
    .filter((rating) => !rating.isHidden && rating.score !== null)
    .map((rating) => rating.score as number);

  const averageScore =
    visibleScores.length > 0
      ? Math.round(
          (visibleScores.reduce((sum, score) => sum + score, 0) /
            visibleScores.length) *
            100,
        ) / 100
      : null;

  const scoreDifference =
    myRating?.score !== null &&
    myRating?.score !== undefined &&
    partnerRating &&
    !partnerRating.isHidden &&
    partnerRating.score !== null
      ? Math.round(Math.abs(myRating.score - partnerRating.score) * 10) / 10
      : null;

  const rawPhotos = Array.isArray(entry.entry_photos) ? entry.entry_photos : [];
  const photos: DiaryEntryPhoto[] = [...rawPhotos]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((photo) => ({
      id: photo.id,
      entry_id: photo.entry_id,
      storage_path: photo.storage_path,
      caption: photo.caption,
      created_at: photo.created_at,
      signedUrl: null,
    }));

  return {
    id: entry.id,
    movie_id: entry.movie_id,
    watched_on: entry.watched_on,
    watched_where: entry.watched_where,
    occasion: entry.occasion,
    shared_note: entry.shared_note,
    blind_rating: entry.blind_rating,
    created_by: entry.created_by,
    created_at: entry.created_at,
    updated_at: entry.updated_at,
    movie,
    myRating,
    partnerRating,
    ratings: projectedRatings,
    averageScore,
    scoreDifference,
    photos,
    posterSignedUrl: null,
  };
}
