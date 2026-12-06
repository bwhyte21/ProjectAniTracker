import { createFileRoute } from "@tanstack/react-router";
import { AiringSchedulePanel } from "@/components/anime/AiringSchedulePanel";
import { AnimeCarousel } from "@/components/anime/AnimeCarousel";
import { RouteError } from "@/components/RouteError";
import {
  useSeasonalPopularAnime,
  useTopAnime,
  useTrendingAnime,
  useUpcomingAnime,
} from "@/lib/anilist/hooks";
import { getNextSeason } from "@/lib/anilist/season";

export const Route = createFileRoute("/")({
  component: HomePage,
  errorComponent: RouteError,
});

function HomePage() {
  const seasonalQuery = useSeasonalPopularAnime();
  const trendingQuery = useTrendingAnime();
  const topQuery = useTopAnime(25);
  const nextSeason = getNextSeason();
  const upcomingQuery = useUpcomingAnime(nextSeason.season, nextSeason.seasonYear);

  return (
    <div className="flex flex-col gap-10 p-8 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <AnimeCarousel title="Popular This Season" viewMoreTo="/season" query={seasonalQuery} />
        <AnimeCarousel title="Trending Now" viewMoreTo="/trending" query={trendingQuery} />
        <AnimeCarousel title="Top Series" viewMoreTo="/top" query={topQuery} />
        <AnimeCarousel title="Upcoming" viewMoreTo="/upcoming" query={upcomingQuery} />
      </div>
      <AiringSchedulePanel />
    </div>
  );
}
