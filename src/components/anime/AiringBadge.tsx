import { airingBadgeLabel } from "@/lib/anilist/airing";
import type { NextAiringEpisode } from "@/lib/anilist/types";

interface AiringBadgeProps {
  nextAiring: NextAiringEpisode;
}

export function AiringBadge({ nextAiring }: AiringBadgeProps) {
  return (
    <span className="absolute bottom-2 left-2 rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
      {airingBadgeLabel(nextAiring, new Date())}
    </span>
  );
}
