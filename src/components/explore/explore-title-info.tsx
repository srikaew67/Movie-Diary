"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import { formatWatchedDate, isValidIsoDate } from "@/lib/date";
import type { TmdbExploreResult } from "@/lib/tmdb/types";
import { loadTitleInfo, type TitleInfo } from "./load-title-info";

const labels = COPY.explore;

export function ExploreTitleInfo({ movie }: { movie: TmdbExploreResult }) {
  const type = movie.mediaType ?? "movie";
  const [info, setInfo] = useState<TitleInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    loadTitleInfo(movie).then((data) => {
      if (!active) return;
      if (data) setInfo(data);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [movie, attempt]);

  const date =
    movie.releaseDate && isValidIsoDate(movie.releaseDate)
      ? movie.releaseDate
      : info?.date;
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        {date && isValidIsoDate(date) && (
          <>
            <dt className="text-muted-foreground">
              {type === "tv" ? labels.firstAired : labels.release}
            </dt>
            <dd className="font-medium">{formatWatchedDate(date)}</dd>
          </>
        )}
        {info?.runtime && (
          <>
            <dt className="text-muted-foreground">
              {type === "tv" ? labels.episodeRuntime : labels.runtime}
            </dt>
            <dd className="font-medium">{info.runtime}</dd>
          </>
        )}
      </dl>
      {failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          {labels.detailsError}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFailed(false);
              retry((n) => n + 1);
            }}
          >
            {labels.retry}
          </Button>
        </div>
      ) : (
        !info && (
          <p role="status" className="text-muted-foreground">
            {labels.loading}
          </p>
        )
      )}
    </div>
  );
}
