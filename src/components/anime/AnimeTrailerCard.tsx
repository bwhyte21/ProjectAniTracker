import { useState } from "react";
import { Play } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trailerEmbedUrl } from "@/lib/anilist/media";
import type { MediaTrailer } from "@/lib/anilist/types";

interface AnimeTrailerCardProps {
  trailer: MediaTrailer;
}

// The poster loads from i.ytimg.com, but nothing loads from YouTube itself
// until the user clicks; the click swaps the poster for a no-cookie embed
// without an autoplay parameter (honoring prefers-reduced-motion). The
// iframe sends a strict-origin referer, without which YouTube's player
// fails with Error 153.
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
            className="mx-auto block aspect-video w-full max-w-3xl rounded-lg"
            src={embedUrl}
            title="Trailer"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            className="relative mx-auto block aspect-video w-full max-w-3xl cursor-pointer overflow-hidden rounded-lg"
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
