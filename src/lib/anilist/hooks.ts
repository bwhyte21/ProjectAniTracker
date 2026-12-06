import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { AniListNetworkError } from "./client";
import {
  animeById,
  genreCollection,
  libraryAiring,
  searchAnime,
  seasonalPopularAnime,
  topAnime,
  trendingAnime,
  upcomingAnime,
  type SearchAnimeFilters,
} from "./queries";
import { getCurrentSeason } from "./season";
import type { MediaSeason } from "./types";

// Auto-retry targets transient connectivity only: at most two retries with
// TanStack's default exponential backoff. Rate-limit and GraphQL errors are
// deterministic, so they surface immediately.
export function retryNetworkErrors(failureCount: number, error: Error): boolean {
  return error instanceof AniListNetworkError && failureCount < 2;
}

// TanStack derives refetchOnReconnect from networkMode when left unset, and
// the app-wide networkMode "always" (local IPC must run offline) would
// silently disable reconnect refetches, so every hook opts back in.

// Browse data changes slowly; five minutes is fresh enough that focus
// refetches stop consuming request budget (Phase 27).
const BROWSE_STALE_TIME_MS = 5 * 60 * 1000;

export function useSearchAnime(filters: SearchAnimeFilters) {
  const hasQuery =
    filters.search.trim().length > 0 ||
    filters.genre !== undefined ||
    filters.season !== undefined ||
    filters.seasonYear !== undefined;
  return useInfiniteQuery({
    queryKey: ["anilist", "search", filters],
    queryFn: ({ pageParam }) => searchAnime(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasNextPage ? lastPageParam + 1 : undefined,
    enabled: hasQuery,
    retry: retryNetworkErrors,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useGenreCollection() {
  return useQuery({
    queryKey: ["anilist", "genres"],
    queryFn: genreCollection,
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useTrendingAnime() {
  return useQuery({
    queryKey: ["anilist", "trending"],
    queryFn: trendingAnime,
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useSeasonalPopularAnime() {
  const { season, seasonYear } = getCurrentSeason();
  return useQuery({
    queryKey: ["anilist", "seasonal", season, seasonYear],
    queryFn: seasonalPopularAnime,
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useTopAnime(count: number) {
  return useQuery({
    queryKey: ["anilist", "top", count],
    queryFn: () => topAnime(count),
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useUpcomingAnime(season: MediaSeason, seasonYear: number) {
  return useQuery({
    queryKey: ["anilist", "upcoming", season, seasonYear],
    queryFn: () => upcomingAnime(season, seasonYear),
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useAnimeById(id: number) {
  return useQuery({
    queryKey: ["anilist", "anime", id],
    queryFn: () => animeById(id),
    retry: retryNetworkErrors,
    refetchOnReconnect: true,
  });
}

// One batched request for the tracked ids' next-episode data (Phase 30).
// Offline it simply errors and the badges disappear; the library itself
// renders from SQLite.
export function useLibraryAiring(ids: number[]) {
  return useQuery({
    queryKey: ["anilist", "library-airing", ids],
    queryFn: () => libraryAiring(ids),
    enabled: ids.length > 0,
    retry: retryNetworkErrors,
    staleTime: BROWSE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}
