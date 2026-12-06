import { AnimeCard } from "@/components/anime/AnimeCard";
import type { AniListMedia, RecommendationMedia, RecommendationNode } from "@/lib/anilist/types";

export function sharedGenreCount(genres: string[] | null, other: string[] | null): number {
  if (!genres || !other) {
    return 0;
  }
  const own = new Set(genres);
  return other.filter((genre) => own.has(genre)).length;
}

function recommendationToMedia(node: RecommendationMedia): AniListMedia {
  return {
    id: node.id,
    title: node.title,
    coverImage: node.coverImage,
    episodes: node.episodes,
    season: null,
    seasonYear: null,
    averageScore: node.averageScore,
    format: node.format,
  };
}

interface AnimeRecommendationsProps {
  nodes: RecommendationNode[] | null;
  genres: string[] | null;
  libraryIds: Set<number>;
}

export function AnimeRecommendations({ nodes, genres, libraryIds }: AnimeRecommendationsProps) {
  const entries = (nodes ?? []).flatMap((node) =>
    node.mediaRecommendation ? [node.mediaRecommendation] : [],
  );

  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No recommendations yet</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {entries.map((entry) => {
        const shared = sharedGenreCount(genres, entry.genres);
        const inLibrary = libraryIds.has(entry.id);
        return (
          <div key={entry.id} className="relative">
            {(shared > 0 || inLibrary) && (
              <div className="pointer-events-none absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
                {shared > 0 && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                    {shared} shared {shared === 1 ? "genre" : "genres"}
                  </span>
                )}
                {inLibrary && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                    In your library
                  </span>
                )}
              </div>
            )}
            <AnimeCard media={recommendationToMedia(entry)} />
          </div>
        );
      })}
    </div>
  );
}
