import { expect, test } from "@playwright/test";
import { installAniListMock, installIpcMock } from "./mocks";

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
});

test("typing updates the URL params and loads results", async ({ page }) => {
  await page.goto("/search");
  await page.getByLabel("Search anime").fill("Frieren");
  await expect(page).toHaveURL(/\/search\?q=Frieren$/);
  await expect(page.getByRole("link", { name: /Frieren: Beyond Journey/ })).toBeVisible();
});

test("the genre dropdown hides Hentai while the mature toggle is off", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("combobox").filter({ hasText: "Any genre" }).click();
  await expect(page.getByRole("option", { name: "Action" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Hentai" })).toHaveCount(0);
});

test("the details back button returns to the search with state intact", async ({ page }) => {
  await page.goto("/search");
  await page.getByLabel("Search anime").fill("Frieren");
  const card = page.getByRole("link", { name: /Frieren: Beyond Journey/ });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page).toHaveURL(/\/anime\/21$/);
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/search\?q=Frieren$/);
  await expect(page.getByLabel("Search anime")).toHaveValue("Frieren");
  await expect(page.getByRole("link", { name: /Frieren: Beyond Journey/ })).toBeVisible();
});

test("clicking a genre chip on a detail page searches by that genre", async ({ page }) => {
  await page.goto("/anime/21");
  await page.getByRole("link", { name: "Adventure", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?genre=Adventure$/);
  await expect(page.getByRole("combobox").filter({ hasText: "Adventure" })).toBeVisible();
  // The genre-filtered fixture serves Frieren and Cowboy Bebop, not Spy x
  // Family, proving the genre reached AniList and not just the URL.
  await expect(page.getByRole("link", { name: /Frieren: Beyond Journey/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Spy x Family/ })).toHaveCount(0);

  // Back returns to the anime (Phase 12 history behavior).
  await page.goBack();
  await expect(page).toHaveURL(/\/anime\/21$/);
  await expect(page.getByRole("heading", { name: "Sousou no Frieren", exact: true })).toBeVisible();
});

test("deep-linking straight to a detail page hides the back button", async ({ page }) => {
  await page.goto("/anime/21");
  await expect(page.getByRole("heading", { name: "Sousou no Frieren", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  // Related entries: the anime sequel shows, the manga SOURCE edge is filtered.
  await expect(page.getByRole("heading", { name: "Related Entries" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Frieren Season 2/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /manga/ })).toHaveCount(0);
  // Synopsis HTML is stripped: entities decode, no tags render.
  await expect(page.getByText("she made & kept friends.")).toBeVisible();
});

test("the detail page tabs show cast and recommendations", async ({ page }) => {
  // Spy x Family (164636) is already tracked, so its recommendation card
  // carries the "In your library" badge.
  await page.addInitScript(`
    window.__E2E_LIBRARY = [{
      anilist_id: 164636,
      title: "Spy x Family",
      cover_image_path: "covers/164636.jpg",
      episode_count: 12,
      season: "SPRING",
      year: 2022,
      format: "TV",
      status: "watching",
      episodes_seen: 5,
      saved_at: "2024-01-01T00:00:00.000Z",
      updated_at: "2024-01-01T00:00:00.000Z",
    }];
  `);
  await page.goto("/anime/21");

  // Info is the default tab: today's content renders without a click.
  await expect(page.getByRole("heading", { name: "Synopsis" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Related Entries" })).toBeVisible();
  await expect(page.getByText("No cast listed")).toBeHidden();
  await expect(page.getByText("No recommendations yet")).toBeHidden();

  // Cast: character rows with Sub/Dub voice actors; a missing English VA
  // renders a muted dash.
  await page.getByRole("tab", { name: "Cast" }).click();
  await expect(page.getByText("Fern", { exact: true })).toBeVisible();
  await expect(page.getByText("Kana Ichinose")).toBeVisible();
  await expect(page.getByText("Jad Saxton")).toBeVisible();
  await expect(page.getByText("Nobuhiko Okamoto")).toBeVisible();
  await expect(page.getByText("-", { exact: true })).toBeVisible();

  // Cast names open the person's AniList biography page externally through
  // tauri-plugin-opener; a node without siteUrl stays plain text.
  await page.getByRole("button", { name: "Fern", exact: true }).click();
  await page.getByRole("button", { name: "Kana Ichinose", exact: true }).click();
  const openedUrls = await page.evaluate(
    () => (window as Window & { __E2E_OPEN_URLS?: string[] }).__E2E_OPEN_URLS ?? [],
  );
  expect(openedUrls).toEqual([
    "https://anilist.co/character/300001",
    "https://anilist.co/staff/300002",
  ]);
  await expect(page.getByRole("button", { name: "Himmel", exact: true })).toHaveCount(0);

  // Recommendations: badge for shared genres, badge for a tracked id.
  await page.getByRole("tab", { name: "Recommendations" }).click();
  await expect(page.getByRole("link", { name: /Spy x Family/ })).toBeVisible();
  await expect(page.getByText("2 shared genres")).toBeVisible();
  await expect(page.getByText("In your library")).toBeVisible();
  await expect(page.getByRole("link", { name: /Made in Abyss/ })).toBeVisible();
});

test("the Source row links purchasable sources to a store search", async ({ page }) => {
  // Frieren is a MANGA adaptation: the Source row opens a MangaMart title
  // search through the opener, never an href.
  await page.goto("/anime/21");
  const source = page.getByRole("button", { name: "Manga", exact: true });
  await expect(source).toBeVisible();
  await source.click();
  const openedUrls = await page.evaluate(
    () => (window as Window & { __E2E_OPEN_URLS?: string[] }).__E2E_OPEN_URLS ?? [],
  );
  expect(openedUrls).toEqual([
    "https://mangamart.com/search?q=Frieren%3A%20Beyond%20Journey's%20End",
  ]);

  // An original work has nothing to buy: plain text, no button.
  await page.goto("/anime/23");
  await expect(page.getByText("Original", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Original", exact: true })).toHaveCount(0);
});
