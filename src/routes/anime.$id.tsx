import { createFileRoute, useRouter } from "@tanstack/react-router";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ArrowLeft, ExternalLink, Minus, Plus } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { AnimeCast } from "@/components/anime/AnimeCast";
import { AnimeInfoCard } from "@/components/anime/AnimeInfoCard";
import { AnimeNextEpisodeCard } from "@/components/anime/AnimeNextEpisodeCard";
import { AnimeRecommendations } from "@/components/anime/AnimeRecommendations";
import { AnimeScheduleCard } from "@/components/anime/AnimeScheduleCard";
import { AnimeTrailerCard } from "@/components/anime/AnimeTrailerCard";
import { CoverImage } from "@/components/anime/CoverImage";
import { OfflineNotice, OfflineState } from "@/components/anime/OfflineState";
import { RouteError } from "@/components/RouteError";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnimeById } from "@/lib/anilist/hooks";
import { reportError } from "@/lib/errors";
import { parseAnimeId, sourceSearchUrl, synopsisText } from "@/lib/anilist/media";
import { relatedAnime } from "@/lib/anilist/queries";
import { deriveSeason, SEASON_LABELS } from "@/lib/anilist/season";
import type {
  AnimeDetailMedia,
  MediaFormat,
  MediaSource,
  NextAiringEpisode,
} from "@/lib/anilist/types";
import {
  useDeleteAnime,
  useLibrary,
  useSaveAnime,
  useUpdateEpisodesSeen,
  useUpdateWatchStatus,
} from "@/lib/library/hooks";
import {
  WATCH_STATUSES,
  WATCH_STATUS_LABELS,
  isWatchStatus,
  shouldAutoComplete,
  type TrackedAnime,
  type WatchStatus,
} from "@/lib/library/types";

export const Route = createFileRoute("/anime/$id")({
  component: AnimeDetailPage,
  errorComponent: RouteError,
});

const FORMAT_LABELS: Record<MediaFormat, string> = {
  TV: "TV",
  TV_SHORT: "TV Short",
  MOVIE: "Movie",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music",
};

function humanizeEnum(value: string): string {
  return value
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

// Phase 25 boundary rule: the store search URL only opens externally
// through the opener plugin, and only after an https check -- it is never
// rendered as an href.
function openSourceSearch(url: string): void {
  if (!url.startsWith("https://")) {
    return;
  }
  openUrl(url).catch(reportError);
}

// Purchasable sources link to a store search; everything else renders
// today's plain text.
function SourceValue({ source, title }: { source: MediaSource | null; title: string }) {
  const url = sourceSearchUrl(source, title);
  if (!source || !url) {
    return <span>{source ? humanizeEnum(source) : "-"}</span>;
  }
  return (
    <button
      type="button"
      title={url}
      className="inline-flex items-center gap-1 text-left text-sm text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => openSourceSearch(url)}
    >
      {humanizeEnum(source)}
      <ExternalLink aria-hidden="true" className="size-3" />
    </button>
  );
}

// While a show is RELEASING, nextAiringEpisode.episode - 1 is the latest
// aired episode; a null nextAiringEpisode (finished, or the finale just
// aired) falls back to episode_count. A null return means uncapped (TBA).
export function maxWatchableEpisodes(
  nextAiringEpisode: NextAiringEpisode | null | undefined,
  episodeCount: number | null,
): number | null {
  if (nextAiringEpisode) {
    return nextAiringEpisode.episode - 1;
  }
  return episodeCount;
}

function AnimeDetailPage() {
  const { id } = Route.useParams();
  const router = useRouter();
  const animeId = parseAnimeId(id);

  if (animeId === null) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8">
        <h1 className="text-3xl font-bold">Anime Detail</h1>
        <p className="text-muted-foreground">Invalid anime ID: {id}</p>
      </div>
    );
  }

  return (
    <>
      {router.history.canGoBack() && (
        <div className="px-8 pt-8">
          <Button variant="outline" size="sm" onClick={() => router.history.back()}>
            <ArrowLeft /> Back
          </Button>
        </div>
      )}
      <AnimeDetail animeId={animeId} />
    </>
  );
}

function AnimeDetail({ animeId }: { animeId: number }) {
  const { data: detail, error, isPending, isError, refetch } = useAnimeById(animeId);
  const { data: library, isPending: libraryIsPending } = useLibrary();
  const tracked = library?.find((anime) => anime.anilist_id === animeId) ?? null;

  if (isPending || (isError && libraryIsPending)) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">Loading anime...</p>
      </div>
    );
  }
  if (isError) {
    if (tracked) {
      return <TrackedAnimeDetail tracked={tracked} onRetry={refetch} />;
    }
    return <OfflineState error={error} onRetry={refetch} />;
  }
  if (!detail) {
    return null;
  }

  const related = relatedAnime(detail);
  const title = detail.title.english ?? detail.title.romaji ?? "Unknown title";
  const { season, seasonYear } = deriveSeason(detail.startDate, detail.season, detail.seasonYear);
  const seasonText = season && seasonYear ? `${SEASON_LABELS[season]} ${seasonYear}` : null;
  const studios = (detail.studios?.nodes ?? []).map((studio) => studio.name).join(", ");
  const genres = detail.genres ?? [];
  const libraryIds = new Set((library ?? []).map((anime) => anime.anilist_id));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-8">
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="flex w-full shrink-0 flex-col gap-4 md:w-60">
          <CoverImage
            src={detail.coverImage?.large}
            alt={`Cover image for ${title}`}
            className="aspect-2/3 w-full rounded-xl object-cover"
          />
          <TrackingControls detail={detail} tracked={tracked} libraryPending={libraryIsPending} />
          <AnimeInfoCard
            type={detail.format ? FORMAT_LABELS[detail.format] : "-"}
            episodes={detail.episodes ?? "TBA"}
            status={detail.status ? humanizeEnum(detail.status) : "-"}
            season={seasonText ?? "-"}
            studios={studios || "-"}
            source={<SourceValue source={detail.source} title={title} />}
            score={detail.averageScore ?? "-"}
            genres={genres}
          />
          <AnimeScheduleCard
            nodes={detail.airingSchedule?.nodes ?? null}
            nextAiringEpisode={detail.nextAiringEpisode}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-bold">{detail.title.romaji ?? title}</h1>
            {detail.title.english && detail.title.english !== detail.title.romaji && (
              <p className="text-lg text-muted-foreground">{detail.title.english}</p>
            )}
            {detail.title.native && (
              <p className="text-sm text-muted-foreground">{detail.title.native}</p>
            )}
          </div>
          <Tabs defaultValue="info">
            <TabsList>
              <TabsTrigger value="info">Info</TabsTrigger>
              <TabsTrigger value="cast">Cast</TabsTrigger>
              <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
            </TabsList>
            <TabsContent value="info" className="mt-4 flex flex-col gap-6">
              {detail.description && (
                <Card>
                  <CardContent className="flex flex-col gap-2">
                    <h2 className="text-lg font-bold">Synopsis</h2>
                    <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                      {synopsisText(detail.description)}
                    </p>
                  </CardContent>
                </Card>
              )}
              {detail.trailer && <AnimeTrailerCard trailer={detail.trailer} />}
              {detail.nextAiringEpisode && (
                <AnimeNextEpisodeCard
                  nextAiringEpisode={detail.nextAiringEpisode}
                  hasDub={(detail.characters?.edges ?? []).some(
                    (edge) => (edge.dubVAs ?? []).length > 0,
                  )}
                />
              )}
              {related.length > 0 && (
                <section className="flex flex-col gap-3">
                  <h2 className="text-xl font-bold">Related Entries</h2>
                  <div className="anime-card-grid">
                    {related.map((media) => (
                      <AnimeCard key={media.id} media={media} />
                    ))}
                  </div>
                </section>
              )}
            </TabsContent>
            <TabsContent value="cast" className="mt-4">
              <AnimeCast edges={detail.characters?.edges ?? null} />
            </TabsContent>
            <TabsContent value="recommendations" className="mt-4">
              <AnimeRecommendations
                nodes={detail.recommendations?.nodes ?? null}
                genres={genres}
                libraryIds={libraryIds}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function TrackedAnimeDetail({ tracked, onRetry }: { tracked: TrackedAnime; onRetry: () => void }) {
  const seasonText =
    tracked.season || tracked.year
      ? [tracked.season ? humanizeEnum(tracked.season) : null, tracked.year]
          .filter(Boolean)
          .join(" ")
      : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-8">
      <OfflineNotice message="Showing saved data." onRetry={onRetry} />
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="flex w-full shrink-0 flex-col gap-4 md:w-60">
          <CoverImage
            src={convertFileSrc(tracked.cover_image_path)}
            alt={`Cover image for ${tracked.title}`}
            className="aspect-2/3 w-full rounded-xl object-cover"
          />
          <TrackingControls detail={null} tracked={tracked} libraryPending={false} />
          <AnimeInfoCard
            type={
              tracked.format
                ? (FORMAT_LABELS[tracked.format as MediaFormat] ?? tracked.format)
                : "-"
            }
            episodes={tracked.episode_count ?? "TBA"}
            season={seasonText ?? "-"}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-3xl font-bold">{tracked.title}</h1>
        </div>
      </div>
    </div>
  );
}

function TrackingControls({
  detail,
  tracked,
  libraryPending,
}: {
  detail: AnimeDetailMedia | null;
  tracked: TrackedAnime | null;
  libraryPending: boolean;
}) {
  const saveAnimeMutation = useSaveAnime();
  const updateWatchStatusMutation = useUpdateWatchStatus();
  const updateEpisodesSeenMutation = useUpdateEpisodesSeen();
  const deleteAnimeMutation = useDeleteAnime();

  const mutationError =
    saveAnimeMutation.error ??
    updateWatchStatusMutation.error ??
    updateEpisodesSeenMutation.error ??
    deleteAnimeMutation.error;

  const cover = detail?.coverImage?.large ?? "";
  const title = detail?.title.english ?? detail?.title.romaji ?? "Unknown title";
  const nextAiring = detail?.nextAiringEpisode ?? null;
  // The live count wins whenever the detail query has data; the offline
  // TrackedAnimeDetail variant falls back to the (refreshed) snapshot.
  const episodeCount = detail?.episodes ?? tracked?.episode_count ?? null;
  const maxWatchable = tracked ? maxWatchableEpisodes(nextAiring, episodeCount) : null;
  const airedCapReached =
    tracked !== null &&
    nextAiring !== null &&
    maxWatchable !== null &&
    tracked.episodes_seen >= maxWatchable;

  function handleSave(status: WatchStatus) {
    if (!detail) {
      return;
    }
    const { season, seasonYear } = deriveSeason(detail.startDate, detail.season, detail.seasonYear);
    saveAnimeMutation.mutate({
      anilistId: detail.id,
      title,
      coverImageUrl: cover,
      episodeCount: detail.episodes,
      season,
      year: seasonYear,
      format: detail.format,
      status,
      episodesSeen: status === "completed" && detail.episodes !== null ? detail.episodes : 0,
    });
  }

  const increaseButton = tracked && (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label="Increase episodes seen"
      disabled={
        (maxWatchable !== null && tracked.episodes_seen >= maxWatchable) ||
        updateEpisodesSeenMutation.isPending
      }
      onClick={() => {
        const nextEpisodesSeen = tracked.episodes_seen + 1;
        updateEpisodesSeenMutation.mutate({
          anilistId: tracked.anilist_id,
          episodesSeen: nextEpisodesSeen,
        });
        if (shouldAutoComplete(tracked.status, nextEpisodesSeen, episodeCount)) {
          updateWatchStatusMutation.mutate({
            anilistId: tracked.anilist_id,
            status: "completed",
          });
        }
      }}
    >
      <Plus />
    </Button>
  );

  return (
    <div className="flex flex-col gap-3">
      {tracked === null ? (
        detail ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button disabled={!cover || libraryPending}>Add to Library</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {WATCH_STATUSES.map((status) => (
                <DropdownMenuItem key={status} onClick={() => handleSave(status)}>
                  {WATCH_STATUS_LABELS[status]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase">
              Watch Status
            </span>
            <Select
              value={tracked.status}
              aria-label="Watch status"
              onValueChange={(value) => {
                if (!isWatchStatus(value)) {
                  return;
                }
                updateWatchStatusMutation.mutate({
                  anilistId: tracked.anilist_id,
                  status: value,
                });
                if (value === "completed" && episodeCount !== null) {
                  updateEpisodesSeenMutation.mutate({
                    anilistId: tracked.anilist_id,
                    episodesSeen: episodeCount,
                  });
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WATCH_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {WATCH_STATUS_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase">
              Episodes Seen
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Decrease episodes seen"
                disabled={tracked.episodes_seen <= 0 || updateEpisodesSeenMutation.isPending}
                onClick={() =>
                  updateEpisodesSeenMutation.mutate({
                    anilistId: tracked.anilist_id,
                    episodesSeen: tracked.episodes_seen - 1,
                  })
                }
              >
                <Minus />
              </Button>
              <span className="min-w-16 text-center text-sm">
                {tracked.episodes_seen}
                {episodeCount !== null ? ` / ${episodeCount}` : ""}
              </span>
              {airedCapReached ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* A disabled button never fires the pointer events the tooltip needs. */}
                    <span tabIndex={-1} className="inline-flex">
                      {increaseButton}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>Episode {nextAiring.episode} hasn't aired yet</TooltipContent>
                </Tooltip>
              ) : (
                increaseButton
              )}
            </div>
          </div>
          <Button
            variant="destructive"
            disabled={deleteAnimeMutation.isPending}
            onClick={() => deleteAnimeMutation.mutate(tracked.anilist_id)}
          >
            Remove from Library
          </Button>
        </>
      )}
      {mutationError && <p className="text-sm text-destructive">{mutationError.message}</p>}
    </div>
  );
}
