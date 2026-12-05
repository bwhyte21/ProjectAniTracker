import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimeCardSkeleton } from "@/components/anime/AnimeCardSkeleton";
import { AnimeGrid } from "@/components/anime/AnimeGrid";
import { OfflineState } from "@/components/anime/OfflineState";
import { RouteError } from "@/components/RouteError";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpcomingAnime } from "@/lib/anilist/hooks";
import {
  SEASON_LABELS,
  getNextSeason,
  seasonBlockAfter,
  type CurrentSeason,
} from "@/lib/anilist/season";

export const Route = createFileRoute("/upcoming")({
  component: UpcomingPage,
  errorComponent: RouteError,
});

// The NOT_YET_RELEASED query returns nothing for a season already in
// progress, so the selector only offers future blocks: next season through
// the same season the following year.
function futureSeasonOptions(): CurrentSeason[] {
  const options = [getNextSeason()];
  for (let index = 1; index < 5; index += 1) {
    options.push(seasonBlockAfter(options[index - 1]));
  }
  return options;
}

function seasonKey(block: CurrentSeason): string {
  return `${block.season}-${block.seasonYear}`;
}

function seasonText(block: CurrentSeason): string {
  return `${SEASON_LABELS[block.season]} ${block.seasonYear}`;
}

function UpcomingPage() {
  const options = futureSeasonOptions();
  const [selected, setSelected] = useState(() => seasonKey(options[0]));
  const current = options.find((option) => seasonKey(option) === selected) ?? options[0];
  const { data, error, isPending, isError, refetch } = useUpcomingAnime(
    current.season,
    current.seasonYear,
  );

  return (
    <div className="flex flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Upcoming</h1>
        <Select value={seasonKey(current)} onValueChange={setSelected}>
          <SelectTrigger className="w-40" aria-label="Season">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={seasonKey(option)} value={seasonKey(option)}>
                {seasonText(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {isPending && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, index) => (
            <AnimeCardSkeleton key={index} />
          ))}
        </div>
      )}
      {isError && <OfflineState error={error} onRetry={refetch} />}
      {data && data.length === 0 && (
        <p className="text-sm text-muted-foreground">No anime found.</p>
      )}
      {data && data.length > 0 && <AnimeGrid media={data} />}
    </div>
  );
}
