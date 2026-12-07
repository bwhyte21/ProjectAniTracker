import { describe, expect, it } from "vitest";
import indexCss from "@/index.css?raw";
import { THEMES, isTheme } from "@/lib/theme";

// The Phase 37 contract: every [data-theme] block in index.css has exactly
// one entry in THEMES and vice versa, so a theme added in one place but not
// the other fails here instead of shipping a blank fallback.
describe("THEMES contract with index.css", () => {
  const cssIds = [...indexCss.matchAll(/\[data-theme="([\w-]+)"\]\s*\{/g)].map((m) => m[1]);
  const themeIds = THEMES.map((t) => t.id);

  it("defines a block for every THEMES id", () => {
    // dark is the :root default rather than a [data-theme] block
    expect(cssIds.sort()).toEqual(themeIds.filter((id) => id !== "dark").sort());
    expect(/^:root\s*\{/m.test(indexCss)).toBe(true);
  });

  it("has no duplicate ids or labels", () => {
    expect(new Set(themeIds).size).toBe(themeIds.length);
    expect(new Set(THEMES.map((t) => t.label)).size).toBe(THEMES.length);
  });

  it("gives every theme a four-swatch preview", () => {
    for (const theme of THEMES) {
      expect(theme.swatches).toHaveLength(4);
      for (const swatch of theme.swatches) {
        expect(swatch).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it("accepts every THEMES id and rejects unknown values", () => {
    for (const id of themeIds) {
      expect(isTheme(id)).toBe(true);
    }
    expect(isTheme("solarized")).toBe(false);
    expect(isTheme("")).toBe(false);
  });
});
