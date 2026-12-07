import { expect, test } from "@playwright/test";
import { ANILIST_ENDPOINT, installAniListMock, installIpcMock } from "./mocks";

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
});

async function columnCount(grid: import("@playwright/test").Locator) {
  return grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
}

test("cards stay 176px wide while columns grow with the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/search");
  await page.getByLabel("Search anime").fill("Frieren");
  const card = page.getByRole("link", { name: /Frieren: Beyond Journey/ });
  await expect(card).toBeVisible();
  const grid = page.locator(".anime-card-grid").first();

  expect((await card.boundingBox())?.width).toBe(176);
  const narrowColumns = await columnCount(grid);

  await page.setViewportSize({ width: 1920, height: 800 });
  expect((await card.boundingBox())?.width).toBe(176);
  const wideColumns = await columnCount(grid);

  expect(wideColumns).toBeGreaterThan(narrowColumns);
});

test("the skeleton grid matches the card grid's 176px track size", async ({ page }) => {
  // Hold every AniList request pending so the home page stays in its
  // skeleton state. Installed after installAniListMock, so Playwright's
  // LIFO routing lets this handler win.
  await page.route(ANILIST_ENDPOINT, () => new Promise<void>(() => {}));

  await page.goto("/");
  const skeleton = page.locator(".anime-card-grid [data-slot='card']").first();
  await expect(skeleton).toBeVisible();
  expect((await skeleton.boundingBox())?.width).toBe(176);
});

test("the trailer media stays 768px wide and centered at every viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/anime/21");
  const trailer = page.getByRole("button", { name: "Play trailer" });
  await expect(trailer).toBeVisible();
  expect((await trailer.boundingBox())?.width).toBe(768);

  await page.setViewportSize({ width: 1920, height: 800 });
  expect((await trailer.boundingBox())?.width).toBe(768);

  // Centered within the Trailer card: equal gaps either side (the media is
  // inline-level by default, where margin auto computes to 0 -- hence block).
  const card = page.locator("[data-slot='card']").filter({ hasText: "Trailer" }).first();
  const media = (await trailer.boundingBox())!;
  const box = (await card.boundingBox())!;
  expect(media.x - box.x).toBeCloseTo(box.x + box.width - (media.x + media.width), 0);
});

test("the details page caps its content at 1280px and centers it", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 800 });
  await page.goto("/anime/21");
  await expect(page.getByRole("heading", { name: "Sousou no Frieren", exact: true })).toBeVisible();
  const content = page.locator("main > div.max-w-7xl");

  const wide = await content.boundingBox();
  expect(wide?.width).toBe(1280);
  expect(wide?.x).toBe(320);

  await page.setViewportSize({ width: 1280, height: 800 });
  const narrow = await content.boundingBox();
  expect(narrow?.width).toBe(1280);
  expect(narrow?.x).toBe(0);
});
