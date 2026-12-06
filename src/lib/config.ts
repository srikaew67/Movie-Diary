/**
 * Shared diary rating bounds and increment step (0–5 stars in 0.5 increments).
 * Must stay aligned with the PostgreSQL CHECK constraint on `public.ratings.score`.
 */
export const RATING_MIN = 0;
export const RATING_MAX = 5;
export const RATING_STEP = 0.5;
