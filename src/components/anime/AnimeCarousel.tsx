import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { AnimeCardSkeleton } from "@/components/anime/AnimeCardSkeleton";
import { OfflineState } from "@/components/anime/OfflineState";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { useAutoCycle } from "@/hooks/useAutoCycle";
import type { AniListMedia } from "@/lib/anilist/types";

interface AnimeCarouselProps {
  title: string;
  viewMoreTo: "/season" | "/trending" | "/top" | "/upcoming";
  query: UseQueryResult<AniListMedia[], Error>;
}

export function AnimeCarousel({ title, viewMoreTo, query }: AnimeCarouselProps) {
  const { data, error, isPending, isError } = query;
  const [api, setApi] = useState<CarouselApi>();
  useAutoCycle(api);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        <Link
          to={viewMoreTo}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View More
          <ArrowRight className="size-4" />
        </Link>
      </div>
      {isPending && (
        <div className="anime-card-grid">
          {Array.from({ length: 10 }, (_, index) => (
            <AnimeCardSkeleton key={index} />
          ))}
        </div>
      )}
      {isError && <OfflineState error={error} onRetry={query.refetch} />}
      {data && data.length === 0 && (
        <p className="text-sm text-muted-foreground">No anime found.</p>
      )}
      {data && data.length > 0 && (
        <Carousel opts={{ align: "start" }} setApi={setApi}>
          <CarouselContent>
            {data.map((media) => (
              <CarouselItem key={media.id} className="shrink-0 basis-44">
                <AnimeCard media={media} />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="-left-4" />
          <CarouselNext className="-right-4" />
        </Carousel>
      )}
    </section>
  );
}
