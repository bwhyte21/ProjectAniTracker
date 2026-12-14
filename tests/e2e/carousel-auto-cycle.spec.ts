import { expect, test, type Locator } from "@playwright/test";
import { autoCycleMedia } from "./fixtures";
import { ANILIST_ENDPOINT, installAniListMock, installIpcMock } from "./mocks";

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
  // LIFO routing: added after installAniListMock, this handler wins and
  // serves the overflowing row to every home carousel query. Anything else
  // falls through to the standard fixtures.
  await page.route(ANILIST_ENDPOINT, async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as {
      query?: string;
    };
    const query = body.query ?? "";
    const isHomeQuery = ["TrendingAnime", "SeasonalPopularAnime", "TopAnime", "UpcomingAnime"].some(
      (name) => query.includes(name),
    );
    if (isHomeQuery) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { Page: { media: autoCycleMedia } } }),
      });
    }
    return route.fallback();
  });
});

// At 640px the carousel shows three 192px cards, so the five-card row takes
// two scrollNext steps to cross and wraps on the third tick (~21s).
const VIEWPORT = { width: 640, height: 800 } as const;

function trendingCarousel(page: import("@playwright/test").Page): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Trending Now", exact: true }) })
    .locator("[data-slot='carousel']");
}

// Embla scrolls by transforming the container (the flex child of the
// overflow-hidden viewport), so the scroll position is the transform's
// translateX: 0 at the start, negative while advanced.
function translateX(carousel: Locator): Promise<number> {
  return carousel.locator("[data-slot='carousel-content'] > div").evaluate((el) => {
    const transform = getComputedStyle(el).transform;
    return transform === "none" ? 0 : new DOMMatrix(transform).m41;
  });
}

test("the carousel advances every 7 seconds and wraps to the start", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize(VIEWPORT);
  await page.goto("/");
  const carousel = trendingCarousel(page);
  await expect(carousel).toBeVisible();
  expect(await translateX(carousel)).toBe(0);

  // First tick advances one step right.
  await expect.poll(async () => translateX(carousel), { timeout: 12_000 }).toBeLessThan(0);
  // The end is reached, then the next tick resets to the start.
  await expect.poll(async () => translateX(carousel), { timeout: 30_000 }).toBe(0);
});

test("hovering the carousel pauses the auto-cycle until the pointer leaves", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize(VIEWPORT);
  await page.goto("/");
  const carousel = trendingCarousel(page);
  await expect(carousel).toBeVisible();

  await carousel.hover();
  // Well past two ticks: nothing moves while the pointer rests on the row.
  await page.waitForTimeout(16_000);
  expect(await translateX(carousel)).toBe(0);

  await page.mouse.move(0, 0);
  await expect.poll(async () => translateX(carousel), { timeout: 12_000 }).toBeLessThan(0);
});

test("reduced motion disables the auto-cycle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VIEWPORT);
  await page.goto("/");
  const carousel = trendingCarousel(page);
  await expect(carousel).toBeVisible();

  // Well past two ticks: the position never changes on its own.
  await page.waitForTimeout(16_000);
  expect(await translateX(carousel)).toBe(0);
});
