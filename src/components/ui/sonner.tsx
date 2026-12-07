import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";
import { getActiveTheme, type Theme } from "@/lib/theme";

// Sonner's built-in palettes are hardcoded grays; point them at the theme
// tokens (ADR-0010) so toasts follow the active theme with no hardcoded
// colors. The vars resolve against the [data-theme] blocks like the rest
// of the app. All Phase 37 themes except light are dark-family (ADR-0015),
// so sonner's prop maps light to "light" and everything else to "dark".
const toastTokens = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--border)",
} as CSSProperties;

function sonnerTheme(theme: Theme): "light" | "dark" {
  return theme === "light" ? "light" : "dark";
}

export function Toaster() {
  return <Sonner theme={sonnerTheme(getActiveTheme())} style={toastTokens} />;
}
