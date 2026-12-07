import type { AniListMedia, FuzzyDate, MediaTrailer } from "./types";

// English title preferred, romaji fallback, matching the detail page.
export function animeCardTitle(media: AniListMedia): string {
  return media.title.english ?? media.title.romaji ?? "Unknown title";
}

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

// Unaired shows have no episode count; upcoming cards show the premiere
// date instead. Returns null when the premiere is unknown.
export function premiereLabel(startDate: FuzzyDate | null | undefined): string | null {
  if (startDate?.year == null || startDate.month == null) {
    return null;
  }
  return `Premieres ${MONTH_LABELS[startDate.month - 1]} ${startDate.year}`;
}

// Non-YouTube trailers are rare and out of scope; a null result means the
// detail page renders no trailer section.
export function trailerEmbedUrl(trailer: MediaTrailer): string | null {
  if (trailer.site !== "youtube" || !trailer.id) {
    return null;
  }
  return `https://www.youtube-nocookie.com/embed/${trailer.id}`;
}

export function sharedGenreCount(genres: string[] | null, other: string[] | null): number {
  if (!genres || !other) {
    return 0;
  }
  const own = new Set(genres);
  return other.filter((genre) => own.has(genre)).length;
}

export function parseAnimeId(param: string): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function episodeWord(count: number): string {
  return count === 1 ? "episode" : "episodes";
}

const SYNOPSIS_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#039": "'",
  "#39": "'",
};

export function synopsisText(description: string): string {
  return (
    description
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      // Entities decode before the tag strip so decoding cannot
      // reintroduce HTML into the result (CodeQL
      // js/incomplete-multi-character-sanitization).
      .replace(/&(amp|lt|gt|quot|apos|nbsp|#0?39);/gi, (match, entity: string) => {
        const decoded = SYNOPSIS_ENTITIES[entity.toLowerCase()];
        return decoded ?? match;
      })
      .replace(/<[^>]+>/g, "")
      .trim()
  );
}
