import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { airingCountdown, airingDateTime } from "@/lib/anilist/airing";
import type { NextAiringEpisode } from "@/lib/anilist/types";

interface AnimeNextEpisodeCardProps {
  nextAiringEpisode: NextAiringEpisode;
  hasDub: boolean;
}

// AniList's airing times are the Japanese broadcast only; dub episode timing
// does not exist in the data source, so the Dub row shows availability
// (derived from the Phase 29 dubVAs cast data) instead of a date.
export function AnimeNextEpisodeCard({ nextAiringEpisode, hasDub }: AnimeNextEpisodeCardProps) {
  const now = new Date();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next Episode</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground uppercase">Sub</span>
          <span className="text-sm">
            {airingDateTime(nextAiringEpisode, now)}
            <span className="ml-2 text-muted-foreground">
              {airingCountdown(nextAiringEpisode, now)}
            </span>
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground uppercase">Dub</span>
          {hasDub ? (
            <span className="w-fit rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
              Dub available
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">Sub only</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
