import { MapPin } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { COPY } from "@/lib/copy";
import type { GenreStat, PlaceStat } from "@/lib/stats";

export interface StatsGenresPlacesProps {
  favoriteGenres: GenreStat[];
  topPlaces: PlaceStat[];
}

/**
 * Two-column breakdown of favorite genres and most-frequented watch spots.
 */
export function StatsGenresPlaces({
  favoriteGenres,
  topPlaces,
}: StatsGenresPlacesProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="border-border/90">
        <CardHeader>
          <CardTitle className="text-lg">{COPY.stats.favoriteGenres}</CardTitle>
          <CardDescription>{COPY.stats.mostWatchedGenres}</CardDescription>
        </CardHeader>
        <CardContent>
          {favoriteGenres.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              —
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {favoriteGenres.map((genre) => (
                <li
                  key={genre.genre}
                  className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                >
                  <span className="font-medium text-foreground">
                    {genre.genre}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span>{COPY.stats.filmsCount(genre.count)}</span>
                    <Badge variant="secondary" className="tabular-nums">
                      {genre.avgScore !== null
                        ? `${COPY.stats.avgPrefix} ${genre.avgScore.toFixed(1)}`
                        : COPY.entryDetail.noScoresYet}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.stats.favoritePlaces}</span>
          </CardTitle>
          <CardDescription>{COPY.stats.favoritePlacesDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          {topPlaces.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              —
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {topPlaces.map((place) => (
                <li
                  key={place.place}
                  className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                >
                  <span className="font-medium text-foreground">
                    {place.place}
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    {COPY.stats.filmsCount(place.count)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
