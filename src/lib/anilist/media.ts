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
