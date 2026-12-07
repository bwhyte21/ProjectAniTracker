import { expect, test } from "@playwright/test";
import { installAniListMock, installIpcMock } from "./mocks";

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
});

const themes = [
  { id: "light", label: "Light" },
  { id: "nebula", label: "Nebula" },
  { id: "deep-sea", label: "Deep Sea" },
  { id: "sage", label: "Sage" },
  { id: "crimson", label: "Crimson" },
  { id: "dusk", label: "Dusk" },
  { id: "lagoon", label: "Lagoon" },
  { id: "dark", label: "Dark" },
];

test("theme picker switches each theme and persists across reloads", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "dark");

  // The binary sun/moon toggle is gone (ADR-0015).
  await expect(page.getByRole("button", { name: "Toggle theme" })).toHaveCount(0);

  for (const { id, label } of themes) {
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("menuitem", { name: `Set theme to ${label}` }).click();
    await expect(root).toHaveAttribute("data-theme", id);

    await page.reload();
    await expect(root).toHaveAttribute("data-theme", id);
    expect(await page.evaluate(() => localStorage.getItem("anitracker-theme"))).toBe(id);
  }
});
