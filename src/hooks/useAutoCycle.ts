import { useEffect } from "react";
import type { CarouselApi } from "@/components/ui/carousel";

const TICK_MS = 7000;

// Phase 41: advances a row carousel one step right every 7 seconds, wrapping
// to the start once the end is reached. Pauses while the pointer hovers or a
// child holds focus, and never starts under prefers-reduced-motion.
export function useAutoCycle(api: CarouselApi): void {
  useEffect(() => {
    if (!api) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = api.rootNode();
    let timer: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      timer ??= setInterval(() => {
        if (api.canScrollNext()) {
          api.scrollNext();
        } else {
          api.scrollTo(0);
        }
      }, TICK_MS);
    };

    const stop = () => {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    // pointerenter/pointerleave are boundary events: they fire only when the
    // pointer crosses the root itself, not between cards. focusin/focusout
    // bubble from whichever card link holds focus.
    root.addEventListener("pointerenter", stop);
    root.addEventListener("pointerleave", start);
    root.addEventListener("focusin", stop);
    root.addEventListener("focusout", start);
    start();

    return () => {
      stop();
      root.removeEventListener("pointerenter", stop);
      root.removeEventListener("pointerleave", start);
      root.removeEventListener("focusin", stop);
      root.removeEventListener("focusout", start);
    };
  }, [api]);
}
