import { useState } from "react";
import { Play } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MediaTrailer } from "@/lib/anilist/types";

interface AnimeTrailerCardProps {
  trailer: MediaTrailer;
}

// Non-YouTube trailers are rare and out of scope; a null result means the
// detail page renders no trailer section.
export function trailerEmbedUrl(trailer: MediaTrailer): string | null {
  if (trailer.site !== "youtube" || !trailer.id) {
    return null;
  }
  return `https://www.youtube-nocookie.com/embed/${trailer.id}`;
}

// The poster loads from i.ytimg.com, but nothing loads from YouTube itself
// until the user clicks; the click swaps the poster for a no-cookie embed
// without an autoplay parameter (honoring prefers-reduced-motion).
export function AnimeTrailerCard({ trailer }: AnimeTrailerCardProps) {
  const [playing, setPlaying] = useState(false);
  const embedUrl = trailerEmbedUrl(trailer);

  if (embedUrl === null) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trailer</CardTitle>
      </CardHeader>
      <CardContent>
        {playing ? (
          <iframe
            className="aspect-video w-full rounded-lg"
            src={embedUrl}
            title="Trailer"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-lg"
            aria-label="Play trailer"
            onClick={() => setPlaying(true)}
          >
            <img
              src={trailer.thumbnail ?? ""}
              alt="Trailer thumbnail"
              className="size-full object-cover"
            />
            <span className="absolute inset-0 grid place-items-center bg-black/30">
              <span className="grid size-14 place-items-center rounded-full border-2 border-white/85 bg-black/60">
                <Play className="ml-1 size-6 fill-white text-white" />
              </span>
            </span>
          </button>
        )}
      </CardContent>
    </Card>
  );
}
