import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { airingDateTime } from "@/lib/anilist/airing";
import type { AiringScheduleNode, NextAiringEpisode } from "@/lib/anilist/types";

const MAX_SCHEDULE_EPISODES = 12;

interface AnimeScheduleCardProps {
  nodes: AiringScheduleNode[] | null;
  nextAiringEpisode: NextAiringEpisode | null;
}

// Upcoming episode/date list from Media.airingSchedule(notYetAired: true).
// The node matching nextAiringEpisode is dropped -- the Next Episode card
// directly above already shows it -- so the list starts at the episode
// after next. Shows with no future schedule render no card at all.
export function AnimeScheduleCard({ nodes, nextAiringEpisode }: AnimeScheduleCardProps) {
  if (!nodes) {
    return null;
  }
  const upcoming = nodes.filter(
    (node) => !(nextAiringEpisode && node.episode === nextAiringEpisode.episode),
  );
  if (upcoming.length === 0) {
    return null;
  }

  const now = new Date();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Release Schedule</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col">
          {upcoming.slice(0, MAX_SCHEDULE_EPISODES).map((node) => (
            <div
              key={`${node.episode}-${node.airingAt}`}
              className="flex items-baseline justify-between gap-3 border-b py-1.5 text-sm last:border-b-0"
            >
              <span className="font-medium">Episode {node.episode}</span>
              <span className="text-muted-foreground">{airingDateTime(node, now)}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground italic">
          Times are the Japanese broadcast, shown in your local timezone.
        </p>
      </CardContent>
    </Card>
  );
}
