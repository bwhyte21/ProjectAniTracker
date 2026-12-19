import { describe, expect, it } from "vitest";
import type { LibraryAiringEntry } from "../../src/lib/anilist/queries";
import { episodeCountUpdates } from "../../src/lib/library/episode-count";
import type { TrackedAnime } from "../../src/lib/library/types";

function tracked(anilistId: number, episodeCount: number | null): TrackedAnime {
  return {
    anilist_id: anilistId,
    title: `Show ${anilistId}`,
    cover_image_path: `covers/${anilistId}.jpg`,
    episode_count: episodeCount,
    season: null,
    year: null,
    format: null,
    status: "currently-watching",
    episodes_seen: 10,
    saved_at: "2024-01-01T00:00:00.000Z",
    updated_at: "2024-01-01T00:00:00.000Z",
  };
}

function entry(id: number, episodes: number | null): LibraryAiringEntry {
  return { id, episodes, nextAiringEpisode: null };
}

describe("episodeCountUpdates", () => {
  it("yields one update per row whose live count differs from the snapshot", () => {
    const library = [tracked(1, null), tracked(2, 10), tracked(3, null)];
    const entries = [entry(1, 12), entry(2, 24), entry(3, 13)];

    expect(episodeCountUpdates(library, entries)).toEqual([
      { anilistId: 1, episodeCount: 12 },
      { anilistId: 2, episodeCount: 24 },
      { anilistId: 3, episodeCount: 13 },
    ]);
  });

  it("never overwrites a saved count with a null live value", () => {
    const library = [tracked(1, 12)];
    const entries = [entry(1, null)];

    expect(episodeCountUpdates(library, entries)).toEqual([]);
  });

  it("skips a row whose live count is null even when the snapshot is null", () => {
    const library = [tracked(1, null)];
    const entries = [entry(1, null)];

    expect(episodeCountUpdates(library, entries)).toEqual([]);
  });

  it("produces no write when the live count equals the snapshot", () => {
    const library = [tracked(1, 12)];
    const entries = [entry(1, 12)];

    expect(episodeCountUpdates(library, entries)).toEqual([]);
  });

  it("skips rows with no batched entry", () => {
    const library = [tracked(1, null), tracked(2, null)];
    const entries = [entry(2, 12)];

    expect(episodeCountUpdates(library, entries)).toEqual([{ anilistId: 2, episodeCount: 12 }]);
  });

  it("returns nothing for an empty library", () => {
    expect(episodeCountUpdates([], [entry(1, 12)])).toEqual([]);
  });
});
