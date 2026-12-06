import { openUrl } from "@tauri-apps/plugin-opener";
import { CoverImage } from "@/components/anime/CoverImage";
import { Card, CardContent } from "@/components/ui/card";
import { reportError } from "@/lib/errors";
import type { CharacterEdge, CharacterNameImage, CharacterRole } from "@/lib/anilist/types";

const ROLE_LABELS: Record<CharacterRole, string> = {
  MAIN: "Main",
  SUPPORTING: "Supporting",
  BACKGROUND: "Background",
};

// Phase 25 boundary rule: an API-supplied URL only opens externally through
// the opener plugin, and only after an https check -- it is never rendered
// as an href.
function openBiography(url: string): void {
  if (!url.startsWith("https://")) {
    return;
  }
  openUrl(url).catch(reportError);
}

function BiographyName({ person }: { person: CharacterNameImage }) {
  const name = person.name.full;
  const siteUrl = person.siteUrl;
  if (!name) {
    return null;
  }
  if (!siteUrl) {
    return <span className="text-sm font-semibold">{name}</span>;
  }
  return (
    <button
      type="button"
      title={siteUrl}
      className="text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => openBiography(siteUrl)}
    >
      {name}
    </button>
  );
}

function VoiceActorRow({ label, va }: { label: string; va: CharacterNameImage | null }) {
  const name = va?.name.full ?? null;
  const siteUrl = va?.siteUrl ?? null;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-8 shrink-0 text-[11px] font-medium text-muted-foreground uppercase">
        {label}
      </span>
      {va ? (
        <>
          <CoverImage
            src={va.image?.large}
            alt={`Headshot of ${name ?? "voice actor"}`}
            className="size-8 shrink-0 rounded-full object-cover object-top"
          />
          {name && siteUrl ? (
            <button
              type="button"
              title={siteUrl}
              className="text-left text-xs text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => openBiography(siteUrl)}
            >
              {name}
            </button>
          ) : (
            <span>{name}</span>
          )}
        </>
      ) : (
        <span className="text-muted-foreground">-</span>
      )}
    </div>
  );
}

export function AnimeCast({ edges }: { edges: CharacterEdge[] | null }) {
  if (!edges || edges.length === 0) {
    return <p className="text-sm text-muted-foreground">No cast listed</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {edges.map((edge) => (
        <Card key={edge.node.id} size="sm">
          <CardContent className="flex items-start gap-4">
            <CoverImage
              src={edge.node.image?.large}
              alt={`Image of ${edge.node.name.full ?? "character"}`}
              className="size-14 shrink-0 rounded-full object-cover object-top"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <BiographyName person={edge.node} />
              <span className="text-xs text-muted-foreground">{ROLE_LABELS[edge.role]}</span>
              <div className="mt-1 flex flex-col gap-1.5">
                <VoiceActorRow label="Sub" va={edge.subVAs?.[0] ?? null} />
                <VoiceActorRow label="Dub" va={edge.dubVAs?.[0] ?? null} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
