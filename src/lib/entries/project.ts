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
 * Projects a raw entry row for `currentUserId` into the application `DiaryEntry` shape.
 */
export function projectDiaryEntry(
  entry: RawEntryRecord,
  currentUserId: string,
): DiaryEntry {
  const movie = unwrapSingle(entry.movie) ?? unwrapSingle(entry.movies);
  if (!movie) {
    throw new Error(`Entry ${entry.id} is missing joined movie metadata`);
  }

  const rawRatings = Array.isArray(entry.ratings) ? entry.ratings : [];

  const projectedRatings: DiaryRatingView[] = rawRatings.map((rating) => {
    const profile =
      unwrapSingle(rating.profile) ?? unwrapSingle(rating.profiles);

    return {
      id: rating.id,
      entry_id: rating.entry_id,
      user_id: rating.user_id,
      score: Number(rating.score),
      note: rating.note,
      updated_at: rating.updated_at,
      profile,
    };
  });

  const myRating =
    projectedRatings.find((rating) => rating.user_id === currentUserId) ?? null;
  const partnerRating =
    projectedRatings.find((rating) => rating.user_id !== currentUserId) ?? null;

  const visibleScores = projectedRatings
    .filter((rating) => rating.score !== null)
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
