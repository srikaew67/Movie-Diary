/**
 * Shared diary rating bounds and increment step.
 * Must stay aligned with the PostgreSQL CHECK constraint on `public.ratings.score`.
 */
export const RATING_MIN = 0;
export const RATING_MAX = 10;
export const RATING_STEP = 0.5;
