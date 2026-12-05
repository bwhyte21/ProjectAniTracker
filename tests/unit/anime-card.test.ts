import { describe, expect, it } from "vitest";
import { premiereLabel } from "../../src/components/anime/AnimeCard";

describe("premiereLabel", () => {
  it("formats a known premiere date as month and year", () => {
    expect(premiereLabel({ year: 2027, month: 1, day: null })).toBe("Premieres January 2027");
    expect(premiereLabel({ year: 2026, month: 10, day: 6 })).toBe("Premieres October 2026");
    expect(premiereLabel({ year: 2026, month: 12, day: 1 })).toBe("Premieres December 2026");
  });

  it("returns null when the premiere is unknown", () => {
    expect(premiereLabel(null)).toBeNull();
    expect(premiereLabel(undefined)).toBeNull();
    expect(premiereLabel({ year: null, month: null, day: null })).toBeNull();
    expect(premiereLabel({ year: 2027, month: null, day: null })).toBeNull();
    expect(premiereLabel({ year: null, month: 4, day: 1 })).toBeNull();
  });
});
