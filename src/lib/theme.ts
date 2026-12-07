export type Theme =
  "dark" | "light" | "nebula" | "deep-sea" | "sage" | "crimson" | "dusk" | "lagoon";

export interface ThemeOption {
  id: Theme;
  label: string;
  /** Four-swatch palette preview, darkest-to-brightest (hex). */
  swatches: [string, string, string, string];
}

export const THEMES: ThemeOption[] = [
  {
    id: "dark",
    label: "Dark",
    swatches: ["#0c1622", "#1f2b29", "#628d7c", "#24444b"],
  },
  {
    id: "light",
    label: "Light",
    swatches: ["#ece5c7", "#c2dedc", "#cdc2ae", "#106a7b"],
  },
  {
    id: "nebula",
    label: "Nebula",
    swatches: ["#1d356d", "#52366f", "#86396e", "#c23e73"],
  },
  {
    id: "deep-sea",
    label: "Deep Sea",
    swatches: ["#0b132b", "#1c2541", "#3a506b", "#5bc0be"],
  },
  {
    id: "sage",
    label: "Sage",
    swatches: ["#202734", "#36415a", "#b7d894", "#e0f8c7"],
  },
  {
    id: "crimson",
    label: "Crimson",
    swatches: ["#000000", "#830000", "#bc0202", "#ff0000"],
  },
  {
    id: "dusk",
    label: "Dusk",
    swatches: ["#253c6d", "#30497d", "#455b8a", "#f2842f"],
  },
  {
    id: "lagoon",
    label: "Lagoon",
    swatches: ["#003f3f", "#006161", "#007979", "#e37434"],
  },
];

const STORAGE_KEY = "anitracker-theme";

const THEME_IDS = new Set<string>(THEMES.map((t) => t.id));

export function isTheme(value: string): value is Theme {
  return THEME_IDS.has(value);
}

export function getActiveTheme(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  return attr !== null && isTheme(attr) ? attr : "dark";
}

export function setTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore write failures (private mode, etc.)
  }
}
