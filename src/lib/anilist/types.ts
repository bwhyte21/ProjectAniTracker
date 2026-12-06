export type MediaSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export type MediaFormat = "TV" | "TV_SHORT" | "MOVIE" | "SPECIAL" | "OVA" | "ONA" | "MUSIC";

export type MediaStatus = "FINISHED" | "RELEASING" | "NOT_YET_RELEASED" | "CANCELLED" | "HIATUS";

export type MediaSource =
  | "ORIGINAL"
  | "MANGA"
  | "LIGHT_NOVEL"
  | "VISUAL_NOVEL"
  | "VIDEO_GAME"
  | "OTHER"
  | "NOVEL"
  | "DOUJINSHI"
  | "ANIME"
  | "WEB_NOVEL"
  | "LIVE_ACTION"
  | "GAME"
  | "COMIC"
  | "MULTIMEDIA_PROJECT"
  | "PICTURE_BOOK";

export type MediaRelationType =
  | "SOURCE"
  | "ADAPTATION"
  | "PREQUEL"
  | "SEQUEL"
  | "PARENT"
  | "SIDE_STORY"
  | "CHARACTER"
  | "SUMMARY"
  | "ALTERNATIVE"
  | "SPIN_OFF"
  | "OTHER"
  | "COMPILATION"
  | "CONTAINS";

export type MediaType = "ANIME" | "MANGA";

export interface MediaTitle {
  romaji: string | null;
  english: string | null;
}

export interface MediaCoverImage {
  large: string | null;
}

export interface AniListMedia {
  id: number;
  title: MediaTitle;
  coverImage: MediaCoverImage | null;
  episodes: number | null;
  season: MediaSeason | null;
  seasonYear: number | null;
  averageScore: number | null;
  format: MediaFormat | null;
  // Only the upcoming query requests it; browse/search cards never have it.
  startDate?: FuzzyDate | null;
  // Only airing queries request it; the offline TrackedAnimeDetail never has it.
  nextAiringEpisode?: NextAiringEpisode | null;
}

// AniList populates this only while a show is releasing (or has a scheduled
// premiere); it is null otherwise.
export interface NextAiringEpisode {
  episode: number;
  airingAt: number;
}

export interface AiringScheduleNode {
  airingAt: number;
  episode: number;
}

export interface FuzzyDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

export interface AnimeDetailTitle {
  romaji: string | null;
  english: string | null;
  native: string | null;
}

export interface RelatedMedia {
  id: number;
  type: MediaType | null;
  isAdult: boolean | null;
  title: MediaTitle;
  coverImage: MediaCoverImage | null;
  format: MediaFormat | null;
  episodes: number | null;
  nextAiringEpisode: NextAiringEpisode | null;
}

export interface RelatedMediaEdge {
  relationType: MediaRelationType;
  node: RelatedMedia;
}

export type CharacterRole = "MAIN" | "SUPPORTING" | "BACKGROUND";

export interface CharacterNameImage {
  id: number;
  name: { full: string | null };
  image: { large: string | null } | null;
  siteUrl: string | null;
}

export interface CharacterEdge {
  role: CharacterRole;
  node: CharacterNameImage;
  subVAs: CharacterNameImage[] | null;
  dubVAs: CharacterNameImage[] | null;
}

export interface RecommendationMedia {
  id: number;
  title: MediaTitle;
  coverImage: MediaCoverImage | null;
  format: MediaFormat | null;
  episodes: number | null;
  averageScore: number | null;
  genres: string[] | null;
}

export interface RecommendationNode {
  rating: number | null;
  mediaRecommendation: RecommendationMedia | null;
}

export interface MediaTrailer {
  id: string | null;
  site: string | null;
  thumbnail: string | null;
}

export interface AnimeDetailMedia {
  id: number;
  title: AnimeDetailTitle;
  coverImage: MediaCoverImage | null;
  episodes: number | null;
  status: MediaStatus | null;
  season: MediaSeason | null;
  seasonYear: number | null;
  startDate: FuzzyDate | null;
  averageScore: number | null;
  format: MediaFormat | null;
  source: MediaSource | null;
  genres: string[] | null;
  studios: { nodes: { name: string }[] } | null;
  description: string | null;
  relations: { edges: RelatedMediaEdge[] | null } | null;
  nextAiringEpisode: NextAiringEpisode | null;
  // Only the detail query requests it; the offline TrackedAnimeDetail never
  // has it.
  airingSchedule?: { nodes: AiringScheduleNode[] | null } | null;
  trailer: MediaTrailer | null;
  characters: { edges: CharacterEdge[] | null } | null;
  recommendations: { nodes: RecommendationNode[] | null } | null;
}
