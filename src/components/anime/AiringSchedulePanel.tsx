import { Link } from "@tanstack/react-router";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Info } from "lucide-react";
import { CoverImage } from "@/components/anime/CoverImage";
import { OfflineNotice } from "@/components/anime/OfflineState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { groupScheduleByDay, scheduleEpisodeLabel } from "@/lib/anilist/airing";
import { useLibraryAiring } from "@/lib/anilist/hooks";
import type { NextAiringEpisode } from "@/lib/anilist/types";
import { useLibrary } from "@/lib/library/hooks";
import { useEpisodeCountRefresh } from "@/lib/library/episode-count";

interface ScheduleRow {
  id: number;
  title: string;
  coverPath: string;
  nextAiringEpisode: NextAiringEpisode;
}

// Side panel on the home page listing upcoming episodes for tracked shows.
// Rows join the Phase 30 batched airing query with local SQLite titles and
// covers, so the panel adds no request beyond the one batched query per
// surface (Phase 27). It renders nothing while the library is empty.
export function AiringSchedulePanel() {
  const { data: library } = useLibrary();
  const ids = (library ?? []).map((anime) => anime.anilist_id).sort((a, b) => a - b);
  const { data: airing, isPending, isError, refetch } = useLibraryAiring(ids);
  useEpisodeCountRefresh(library ?? [], airing ?? []);

  if (!library || library.length === 0) {
    return null;
  }

  const trackedById = new Map(library.map((anime) => [anime.anilist_id, anime]));
  const rows: ScheduleRow[] = [];
  for (const entry of airing ?? []) {
    const tracked = trackedById.get(entry.id);
    if (tracked && entry.nextAiringEpisode) {
      rows.push({
        id: entry.id,
        title: tracked.title,
        coverPath: tracked.cover_image_path,
        nextAiringEpisode: entry.nextAiringEpisode,
      });
    }
  }

  const now = new Date();
  const groups = groupScheduleByDay(rows, (row) => row.nextAiringEpisode.airingAt, now);

  return (
    <Card className="w-full shrink-0 xl:w-75">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          Schedule
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="What the schedule shows"
                className="text-muted-foreground"
              >
                <Info className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Only anime in your library are listed here.</TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isPending && <p className="text-sm text-muted-foreground">Loading schedule...</p>}
        {isError && <OfflineNotice message="Airing times unavailable" onRetry={refetch} />}
        {!isPending && !isError && rows.length === 0 && (
          <p className="text-sm text-muted-foreground">No upcoming episodes.</p>
        )}
        {groups.map((group) => (
          <section key={group.label} className="flex flex-col gap-1">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase">{group.label}</h3>
            {group.entries.map((row) => (
              <Link
                key={row.id}
                to="/anime/$id"
                params={{ id: String(row.id) }}
                className="flex items-center gap-3 rounded-lg p-1 transition-colors hover:bg-muted/50"
              >
                <CoverImage
                  src={convertFileSrc(row.coverPath)}
                  alt={`Cover image for ${row.title}`}
                  className="h-11 w-8 shrink-0 rounded-md object-cover"
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{row.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {scheduleEpisodeLabel(row.nextAiringEpisode)}
                  </span>
                </span>
              </Link>
            ))}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
