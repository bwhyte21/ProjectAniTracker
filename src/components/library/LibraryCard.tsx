import { Link } from "@tanstack/react-router";
import { convertFileSrc } from "@tauri-apps/api/core";
import { AiringBadge } from "@/components/anime/AiringBadge";
import { CoverImage } from "@/components/anime/CoverImage";
import { Card } from "@/components/ui/card";
import { episodeWord } from "@/lib/anilist/media";
import type { NextAiringEpisode } from "@/lib/anilist/types";
import { WATCH_STATUS_LABELS, type TrackedAnime } from "@/lib/library/types";

interface LibraryCardProps {
  anime: TrackedAnime;
  nextAiring?: NextAiringEpisode | null;
}

export function LibraryCard({ anime, nextAiring }: LibraryCardProps) {
  return (
    <Link
      to="/anime/$id"
      params={{ id: String(anime.anilist_id) }}
      className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full gap-2 py-0 transition-colors group-hover:bg-muted/50 group-focus-visible:bg-muted/50">
        <div className="relative">
          <CoverImage
            src={convertFileSrc(anime.cover_image_path)}
            alt={`Cover image for ${anime.title}`}
            className="aspect-[2/3] w-full object-cover"
          />
          {nextAiring && <AiringBadge nextAiring={nextAiring} />}
        </div>
        <div className="flex flex-col gap-1 px-3 py-3">
          <h3 className="line-clamp-2 text-sm leading-snug font-medium">{anime.title}</h3>
          <p className="text-xs text-muted-foreground">
            {anime.episode_count !== null
              ? `${anime.episodes_seen} / ${anime.episode_count} ${episodeWord(anime.episode_count)}`
              : `${anime.episodes_seen} ${episodeWord(anime.episodes_seen)}`}
          </p>
          <p className="text-xs text-muted-foreground">{WATCH_STATUS_LABELS[anime.status]}</p>
        </div>
      </Card>
    </Link>
  );
}
