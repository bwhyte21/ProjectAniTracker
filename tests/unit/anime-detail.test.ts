import { describe, expect, it } from "vitest";
import { maxWatchableEpisodes } from "../../src/routes/anime.$id";
import {
  episodeWord,
  parseAnimeId,
  sharedGenreCount,
  sourceSearchUrl,
  synopsisText,
  trailerEmbedUrl,
} from "../../src/lib/anilist/media";

describe("parseAnimeId", () => {
  it("parses positive integer strings", () => {
    expect(parseAnimeId("21")).toBe(21);
    expect(parseAnimeId("1")).toBe(1);
    expect(parseAnimeId("154958")).toBe(154958);
  });

  it("rejects non-positive integers", () => {
    expect(parseAnimeId("0")).toBeNull();
    expect(parseAnimeId("-3")).toBeNull();
  });

  it("rejects non-integers and non-numeric strings", () => {
    expect(parseAnimeId("12.5")).toBeNull();
    expect(parseAnimeId("frieren")).toBeNull();
    expect(parseAnimeId("")).toBeNull();
    expect(parseAnimeId("21abc")).toBeNull();
  });
});

describe("synopsisText", () => {
  it("converts <br> tags to newlines", () => {
    expect(synopsisText("Line one<br>Line two")).toBe("Line one\nLine two");
    expect(synopsisText("Line one<br/>Line two")).toBe("Line one\nLine two");
    expect(synopsisText("Line one<br />Line two")).toBe("Line one\nLine two");
  });

  it("converts paragraph closes to blank lines", () => {
    expect(synopsisText("<p>First.</p><p>Second.</p>")).toBe("First.\n\nSecond.");
  });

  it("strips inline markup", () => {
    expect(synopsisText("A <i>great</i> show")).toBe("A great show");
    expect(synopsisText("<b>Bold</b> &amp; <em>italic</em>")).toBe("Bold & italic");
  });

  it("decodes HTML entities", () => {
    expect(synopsisText("&quot;quoted&quot;")).toBe('"quoted"');
    expect(synopsisText("&#039;apostrophe&#039;")).toBe("'apostrophe'");
    expect(synopsisText("&apos;apos&apos;")).toBe("'apos'");
    expect(synopsisText("&lt;tag&gt;")).toBe("");
    expect(synopsisText("a&nbsp;b")).toBe("a b");
  });

  it("strips tags reintroduced by entity decoding", () => {
    expect(synopsisText("&lt;script&gt;alert(1)&lt;/script&gt;")).toBe("alert(1)");
  });

  it("drops stray angle brackets that never form a complete tag", () => {
    expect(synopsisText("&lt;script")).toBe("script");
    expect(synopsisText("5 &lt; 10")).toBe("5  10");
  });

  it("does not double-decode entities", () => {
    expect(synopsisText("&amp;lt;")).toBe("&lt;");
    expect(synopsisText("&amp;amp;")).toBe("&amp;");
    expect(synopsisText("&amp;quot;quoted&amp;quot;")).toBe("&quot;quoted&quot;");
  });

  it("trims surrounding whitespace", () => {
    expect(synopsisText("  <p>  Hello.  </p>  ")).toBe("Hello.");
  });
});

describe("sharedGenreCount", () => {
  it("counts the intersection of two genre lists", () => {
    const frieren = ["Adventure", "Drama", "Fantasy"];
    expect(sharedGenreCount(frieren, ["Adventure", "Fantasy", "Comedy"])).toBe(2);
    expect(sharedGenreCount(frieren, ["Action", "Mystery"])).toBe(0);
    expect(sharedGenreCount(frieren, frieren)).toBe(3);
  });

  it("treats null genre lists as no overlap", () => {
    expect(sharedGenreCount(null, ["Action"])).toBe(0);
    expect(sharedGenreCount(["Action"], null)).toBe(0);
    expect(sharedGenreCount(null, null)).toBe(0);
  });
});

describe("trailerEmbedUrl", () => {
  it("builds a no-cookie embed URL for a YouTube trailer", () => {
    expect(trailerEmbedUrl({ id: "dQw4w9WgXcQ", site: "youtube", thumbnail: null })).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
  });

  it("returns null for a null trailer id", () => {
    expect(trailerEmbedUrl({ id: null, site: "youtube", thumbnail: null })).toBeNull();
  });

  it("returns null for non-YouTube trailer sites", () => {
    expect(trailerEmbedUrl({ id: "abc123", site: "dailymotion", thumbnail: null })).toBeNull();
  });
});

describe("episodeWord", () => {
  it("singularizes a count of 1", () => {
    expect(episodeWord(1)).toBe("episode");
  });

  it("pluralizes every other count", () => {
    expect(episodeWord(0)).toBe("episodes");
    expect(episodeWord(2)).toBe("episodes");
    expect(episodeWord(12)).toBe("episodes");
  });
});

describe("sourceSearchUrl", () => {
  it("builds a MangaMart search URL for each purchasable source", () => {
    expect(sourceSearchUrl("MANGA", "Frieren")).toBe("https://mangamart.com/search?q=Frieren");
    expect(sourceSearchUrl("LIGHT_NOVEL", "Frieren")).toBe(
      "https://mangamart.com/search?q=Frieren",
    );
    expect(sourceSearchUrl("NOVEL", "Frieren")).toBe("https://mangamart.com/search?q=Frieren");
  });

  it("encodes titles with spaces and punctuation", () => {
    expect(sourceSearchUrl("MANGA", "Frieren: Beyond Journey's End")).toBe(
      "https://mangamart.com/search?q=Frieren%3A%20Beyond%20Journey's%20End",
    );
    expect(sourceSearchUrl("MANGA", "Spy x Family")).toBe(
      "https://mangamart.com/search?q=Spy%20x%20Family",
    );
  });

  it("returns null for non-purchasable sources", () => {
    expect(sourceSearchUrl("ORIGINAL", "Frieren")).toBeNull();
    expect(sourceSearchUrl("VISUAL_NOVEL", "Frieren")).toBeNull();
    expect(sourceSearchUrl("GAME", "Frieren")).toBeNull();
    expect(sourceSearchUrl("OTHER", "Frieren")).toBeNull();
    expect(sourceSearchUrl("PICTURE_BOOK", "Frieren")).toBeNull();
  });

  it("returns null when the source is missing", () => {
    expect(sourceSearchUrl(null, "Frieren")).toBeNull();
    expect(sourceSearchUrl(undefined, "Frieren")).toBeNull();
  });
});

describe("maxWatchableEpisodes", () => {
  it("caps at the episode before nextAiringEpisode while releasing", () => {
    expect(maxWatchableEpisodes({ episode: 11, airingAt: 0 }, 12)).toBe(10);
    expect(maxWatchableEpisodes({ episode: 6, airingAt: 0 }, 12)).toBe(5);
  });

  it("caps at zero when nothing has aired yet", () => {
    expect(maxWatchableEpisodes({ episode: 1, airingAt: 0 }, 12)).toBe(0);
  });

  it("falls back to episode_count when nextAiringEpisode is null", () => {
    expect(maxWatchableEpisodes(null, 12)).toBe(12);
  });

  it("falls back to episode_count when nextAiringEpisode is undefined", () => {
    expect(maxWatchableEpisodes(undefined, 12)).toBe(12);
  });

  it("returns null (uncapped) when neither airing data nor episode_count exists", () => {
    expect(maxWatchableEpisodes(null, null)).toBeNull();
    expect(maxWatchableEpisodes(undefined, null)).toBeNull();
  });
});
