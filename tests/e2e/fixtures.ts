// AniList GraphQL fixtures typed against the app's own interfaces, so
// query-shape changes break compilation instead of silently rotting these.
import type { AniListMedia, AnimeDetailMedia } from "../../src/lib/anilist/types";
import type { LibraryAiringEntry } from "../../src/lib/anilist/queries";

// Inline SVG data URIs keep the suite fully offline -- cover images render
// without a single network request.
function cover(label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#2f3e46"/><text x="100" y="160" fill="#cad2c5" font-family="sans-serif" font-size="16" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function media(
  id: number,
  romaji: string,
  english: string | null,
  episodes: number | null,
): AniListMedia {
  return {
    id,
    title: { romaji, english },
    coverImage: { large: cover(romaji) },
    episodes,
    season: "FALL",
    seasonYear: 2023,
    averageScore: 87,
    format: "TV",
  };
}

export const frieren = media(21, "Sousou no Frieren", "Frieren: Beyond Journey's End", 12);
export const cowboyBebop = media(1, "Cowboy Bebop", "Cowboy Bebop", 26);
export const spyFamily = media(164636, "Spy x Family", null, 12);

export const searchMedia: AniListMedia[] = [frieren, spyFamily, cowboyBebop];

// Served when a search request carries a genre variable (Phase 34): a
// distinct result set so the genre-chip E2E test proves the filter reached
// AniList, not just the URL.
export const genreSearchMedia: AniListMedia[] = [frieren, cowboyBebop];
export const trendingMedia: AniListMedia[] = [cowboyBebop, frieren, spyFamily];
export const seasonalMedia: AniListMedia[] = [spyFamily, frieren];
export const topMedia: AniListMedia[] = [cowboyBebop, frieren, spyFamily];

// Phase 41: a row long enough to overflow a narrow viewport, so the
// auto-cycle E2E test observes scrollNext advancing and then wrapping.
export const autoCycleMedia: AniListMedia[] = Array.from({ length: 5 }, (_, index) =>
  media(7000 + index, `Auto Cycle ${index + 1}`, null, 12),
);

// The Phase 30 batched airing query, answered for the seeded library: frieren
// with an episode airing two days out, so the home schedule panel renders a
// future-dated group.
export const libraryAiringMedia: LibraryAiringEntry[] = [
  {
    id: 21,
    episodes: 12,
    nextAiringEpisode: {
      episode: 10,
      airingAt: Math.floor(Date.now() / 1000) + 2 * 24 * 60 * 60,
    },
  },
];

// Phase 43: a finished show saved while its count was TBA. The batched
// query carries the live 12 while the seeded row's snapshot is null, so
// the refresh writes the missing "/ total" half.
export const finishedAiringEntry: LibraryAiringEntry = {
  id: 6000,
  episodes: 12,
  nextAiringEpisode: null,
};

// Phase 40: thirty releasing shows past AniList's 25-entry default page cap.
// The E2E mock answers each id batch from this pool (see mocks.ts), so a
// library seeded with all thirty proves the chunked query badges every card.
export const libraryAiringPool: LibraryAiringEntry[] = [
  ...libraryAiringMedia,
  ...Array.from({ length: 30 }, (_, index): LibraryAiringEntry => {
    return {
      id: 5000 + index,
      episodes: 12,
      nextAiringEpisode: {
        episode: 5,
        airingAt: Math.floor(Date.now() / 1000) + 2 * 24 * 60 * 60,
      },
    };
  }),
  finishedAiringEntry,
];

// Unaired shows carry a premiere date and no episode count (Phase 28).
function unaired(
  id: number,
  romaji: string,
  english: string | null,
  year: number,
  month: number,
): AniListMedia {
  return {
    ...media(id, romaji, english, null),
    startDate: { year, month, day: null },
  };
}

export const frierenSeason2 = unaired(
  154958,
  "Sousou no Frieren Season 2",
  "Frieren: Beyond Journey's End Season 2",
  2027,
  1,
);
export const oshiNoKoSeason3 = unaired(178324, "Oshi no Ko Season 3", null, 2026, 10);
export const upcomingMedia: AniListMedia[] = [frierenSeason2, oshiNoKoSeason3];

// Includes "Hentai" so the E2E suite exercises the client-side filter that
// hides it while the mature-content toggle is off (Phase 11).
export const genreCollection: string[] = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Hentai",
];

export const frierenDetail: AnimeDetailMedia = {
  id: 21,
  title: {
    romaji: "Sousou no Frieren",
    english: "Frieren: Beyond Journey's End",
    native: "葬送のフリーレン",
  },
  coverImage: { large: cover("Frieren") },
  episodes: 12,
  status: "FINISHED",
  season: "FALL",
  seasonYear: 2023,
  startDate: { year: 2023, month: 10, day: 6 },
  averageScore: 87,
  format: "TV",
  source: "MANGA",
  genres: ["Adventure", "Drama", "Fantasy"],
  studios: { nodes: [{ name: "Madhouse" }] },
  description:
    "<p>The mage Frieren defeated the Demon King.</p><p>Along the way, she made &amp; kept friends.<br />Eternity passes.</p>",
  relations: {
    edges: [
      {
        relationType: "SEQUEL",
        node: {
          id: 154958,
          type: "ANIME",
          isAdult: false,
          title: { romaji: "Sousou no Frieren Season 2", english: null },
          coverImage: { large: cover("Frieren S2") },
          format: "TV",
          episodes: null,
          nextAiringEpisode: null,
        },
      },
      {
        relationType: "SOURCE",
        node: {
          id: 100000,
          type: "MANGA",
          isAdult: false,
          title: { romaji: "Sousou no Frieren (manga)", english: null },
          coverImage: { large: cover("manga") },
          format: null,
          episodes: null,
          nextAiringEpisode: null,
        },
      },
    ],
  },
  nextAiringEpisode: null,
  trailer: { id: "dQw4w9WgXcQ", site: "youtube", thumbnail: cover("Trailer") },
  characters: {
    edges: [
      {
        role: "MAIN",
        node: {
          id: 300001,
          name: { full: "Fern" },
          image: { large: cover("Fern") },
          siteUrl: "https://anilist.co/character/300001",
        },
        subVAs: [
          {
            id: 300002,
            name: { full: "Kana Ichinose" },
            image: { large: cover("Ichinose") },
            siteUrl: "https://anilist.co/staff/300002",
          },
        ],
        dubVAs: [
          {
            id: 300003,
            name: { full: "Jad Saxton" },
            image: { large: cover("Saxton") },
            siteUrl: "https://anilist.co/staff/300003",
          },
        ],
      },
      {
        role: "MAIN",
        // No siteUrl: the name renders as plain text, not a link.
        node: {
          id: 300004,
          name: { full: "Himmel" },
          image: { large: cover("Himmel") },
          siteUrl: null,
        },
        subVAs: [
          {
            id: 300005,
            name: { full: "Nobuhiko Okamoto" },
            image: { large: cover("Okamoto") },
            siteUrl: "https://anilist.co/staff/300005",
          },
        ],
        // No English voice actor: the Dub row renders a muted dash.
        dubVAs: [],
      },
    ],
  },
  recommendations: {
    nodes: [
      {
        rating: 30,
        mediaRecommendation: {
          id: 164636,
          title: { romaji: "Spy x Family", english: null },
          coverImage: { large: cover("Spy x Family") },
          format: "TV",
          episodes: 12,
          averageScore: 85,
          genres: ["Adventure", "Fantasy", "Comedy"],
        },
      },
      {
        rating: 12,
        mediaRecommendation: {
          id: 164990,
          title: { romaji: "Made in Abyss", english: null },
          coverImage: { large: cover("Made in Abyss") },
          format: "TV",
          episodes: 13,
          averageScore: 89,
          genres: ["Action", "Mystery"],
        },
      },
    ],
  },
};

// A releasing show for the Phase 38 aired-episode cap: 12 episodes total with
// episode 11 not yet aired, so the Episodes Seen + caps at 10.
export const releasingDetail: AnimeDetailMedia = {
  ...frierenDetail,
  id: 22,
  title: { romaji: "Gekokujou", english: "Gekokujou", native: null },
  status: "RELEASING",
  nextAiringEpisode: {
    episode: 11,
    airingAt: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
  },
};

// An original work for the Phase 42 source links: nothing to buy, so the
// Source row stays plain text.
export const originalDetail: AnimeDetailMedia = {
  ...frierenDetail,
  id: 23,
  title: { romaji: "Original Work", english: "Original Work", native: null },
  source: "ORIGINAL",
};
