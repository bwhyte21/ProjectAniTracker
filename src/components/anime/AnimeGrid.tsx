import { AnimeCard } from "@/components/anime/AnimeCard";
import type { AniListMedia } from "@/lib/anilist/types";

interface AnimeGridProps {
  media: AniListMedia[];
}

export function AnimeGrid({ media }: AnimeGridProps) {
  return (
    <div className="anime-card-grid">
      {media.map((item) => (
        <AnimeCard key={item.id} media={item} />
      ))}
    </div>
  );
}
