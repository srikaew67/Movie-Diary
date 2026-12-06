-- Switch diary ratings scale from 0..10 to 0..5 in 0.5-star increments.
-- If any legacy 0..10 scores (> 5) exist, scale all existing ratings onto 0..5
-- in 0.5 steps so adding the tightened CHECK constraint succeeds cleanly.

alter table public.ratings
  drop constraint if exists ratings_score_check;

update public.ratings
set score = round(score) / 2.0
where exists (
  select 1 from public.ratings where score > 5
);

alter table public.ratings
  add constraint ratings_score_check
  check (score >= 0 and score <= 5 and mod(score * 10, 5) = 0);
