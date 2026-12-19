import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { LibraryAiringEntry } from "@/lib/anilist/queries";
import { updateEpisodeCount } from "./ipc";
import type { TrackedAnime } from "./types";

export interface EpisodeCountUpdate {
  anilistId: number;
  episodeCount: number;
}

// Pure diff of the save-time episode_count snapshots against the live
// counts riding the batched airing query (Phase 43): an update only where
// the live count is non-null and differs from the snapshot. A null live
// value never overwrites a saved count (an AniList gap must not erase
// data), and an equal value produces no write.
export function episodeCountUpdates(
  library: TrackedAnime[],
  entries: LibraryAiringEntry[],
): EpisodeCountUpdate[] {
  const liveById = new Map(entries.map((entry) => [entry.id, entry.episodes]));
  const updates: EpisodeCountUpdate[] = [];
  for (const anime of library) {
    const live = liveById.get(anime.anilist_id);
    if (live !== null && live !== undefined && live !== anime.episode_count) {
      updates.push({ anilistId: anime.anilist_id, episodeCount: live });
    }
  }
  return updates;
}

// Fires the refresh wherever useLibraryAiring already runs with library
// data in hand (the Library grid and the home schedule panel). Offline the
// batched query errors and entries stay empty, so nothing writes and the
// Library keeps rendering from SQLite. A failed write is skipped silently:
// the snapshot stays stale until the next mount retries it, so a
// background refresh must not surface a toast.
export function useEpisodeCountRefresh(library: TrackedAnime[], entries: LibraryAiringEntry[]) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const updates = episodeCountUpdates(library, entries);
    if (updates.length === 0) {
      return;
    }
    let cancelled = false;
    void Promise.allSettled(updates.map((update) => updateEpisodeCount(update))).then((results) => {
      // Invalidate only when a write landed: if every write failed,
      // refetching would recompute the same diff and retry forever.
      if (!cancelled && results.some((result) => result.status === "fulfilled")) {
        queryClient.invalidateQueries({ queryKey: ["library"] });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [library, entries, queryClient]);
}
