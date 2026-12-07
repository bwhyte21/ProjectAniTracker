import { expect, test } from "@playwright/test";
import { installAniListMock, installIpcMock } from "./mocks";

// Seeds the mocked SQLite library with frieren so the home schedule panel
// (which renders nothing while the library is empty) has data to list.
async function seedLibrary(page: import("@playwright/test").Page): Promise<void> {
  await page.addInitScript(() => {
    (
      window as unknown as {
        __E2E_LIBRARY?: {
          anilist_id: number;
          title: string;
          cover_image_path: string;
          episode_count: number | null;
          season: string | null;
          year: number | null;
          format: string | null;
          status: string;
          episodes_seen: number;
          saved_at: string;
          updated_at: string;
        }[];
      }
    ).__E2E_LIBRARY = [
      {
        anilist_id: 21,
        title: "Sousou no Frieren",
        cover_image_path: "covers/21.jpg",
        episode_count: 12,
        season: "FALL",
        year: 2023,
        format: "TV",
        status: "CURRENT",
        episodes_seen: 9,
        saved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  });
}

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
});

test("the schedule panel tooltip explains its library scope", async ({ page }) => {
  await seedLibrary(page);
  await page.goto("/");

  const panel = page.getByText("Schedule", { exact: true });
  await expect(panel).toBeVisible();

  const info = page.getByRole("button", { name: "What the schedule shows" });
  await info.hover();
  await expect(page.getByText("Only anime in your library are listed here.")).toBeVisible();
});

test("the schedule panel stays hidden while the library is empty", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Schedule", { exact: true })).toHaveCount(0);
});
