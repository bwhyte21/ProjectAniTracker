import { expect, test } from "@playwright/test";
import { installAniListMock, installIpcMock } from "./mocks";

test.beforeEach(async ({ page }) => {
  await installIpcMock(page);
  await installAniListMock(page);
});

test("save round trip: add, library tab, update status and episodes, remove", async ({ page }) => {
  await page.goto("/anime/21");
  await expect(page.getByRole("heading", { name: "Sousou no Frieren", exact: true })).toBeVisible();

  // Add to Library as Plan to Watch -- the button swaps to the status select.
  await page.getByRole("button", { name: "Add to Library" }).click();
  await page.getByRole("menuitem", { name: "Plan to Watch" }).click();
  await expect(page.getByRole("combobox")).toHaveText(/Plan to Watch/);

  // The entry lands in the Library, in its status tab.
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL("/library");
  const card = page.getByRole("link", { name: /Frieren: Beyond Journey/ });
  await expect(card).toBeVisible();
  await expect(card.getByText("Plan to Watch")).toBeVisible();

  await page.getByRole("tab", { name: "Plan to Watch" }).click();
  await expect(page).toHaveURL(/\/library\?status=plan-to-watch$/);
  await expect(card).toBeVisible();
  await page.getByRole("tab", { name: "All" }).click();
  await expect(page).toHaveURL("/library");

  // Reopen the detail page from the card.
  await card.click();
  await expect(page).toHaveURL(/\/anime\/21$/);

  // Switching to Completed auto-fills Episodes Seen with the episode count.
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Completed" }).click();
  await expect(page.getByText("12 / 12")).toBeVisible();

  // The counter controls update episodes seen.
  await page.getByRole("button", { name: "Decrease episodes seen" }).click();
  await expect(page.getByText("11 / 12")).toBeVisible();

  // Reaching the max while Currently Watching auto-completes the show
  // (Phase 36) -- the status select flips in the same interaction.
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Currently Watching" }).click();
  await page.getByRole("button", { name: "Increase episodes seen" }).click();
  await expect(page.getByText("12 / 12")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveText(/Completed/);

  // Remove returns the Add to Library button and empties the Library.
  await page.getByRole("button", { name: "Remove from Library" }).click();
  await expect(page.getByRole("button", { name: "Add to Library" })).toBeVisible();

  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("every releasing show keeps its badge past the 25-entry page cap", async ({ page }) => {
  // Seed a library of 30 tracked shows (Phase 40): the mocked airing
  // endpoint emulates AniList's 25-entry default page cap, so only the
  // chunked, paginated query can badge all thirty cards.
  await page.addInitScript(`
    window.__E2E_LIBRARY = Array.from({ length: 30 }, (_, index) => ({
      anilist_id: 5000 + index,
      title: "Chunked Show " + (index + 1),
      cover_image_path: "covers/" + (5000 + index) + ".jpg",
      episode_count: 12,
      season: "FALL",
      year: 2023,
      format: "TV",
      status: "currently-watching",
      episodes_seen: 4,
      saved_at: "2024-01-01T00:00:00.000Z",
      updated_at: "2024-01-01T00:00:00.000Z",
    }));
  `);
  await page.goto("/library");

  // The All tab badges every releasing card, including the five that a
  // single unpaginated request would drop.
  const cards = page.getByRole("link", { name: /Chunked Show \d+/ });
  await expect(cards).toHaveCount(30);
  await expect(page.getByText(/^Ep 5 /)).toHaveCount(30);

  // The status tab shows the same set of badges.
  await page.getByRole("tab", { name: "Currently Watching" }).click();
  await expect(page).toHaveURL(/\/library\?status=currently-watching$/);
  await expect(cards).toHaveCount(30);
  await expect(page.getByText(/^Ep 5 /)).toHaveCount(30);
});

test("a stale episode-count snapshot refreshes from the batched query", async ({ page }) => {
  // A finished show saved while its count was TBA (Phase 43): the row's
  // snapshot is null while the batched airing query carries the live 12.
  await page.addInitScript(`
    window.__E2E_LIBRARY = [{
      anilist_id: 6000,
      title: "Finished Show",
      cover_image_path: "covers/6000.jpg",
      episode_count: null,
      season: "FALL",
      year: 2023,
      format: "TV",
      status: "completed",
      episodes_seen: 10,
      saved_at: "2024-01-01T00:00:00.000Z",
      updated_at: "2024-01-01T00:00:00.000Z",
    }];
  `);
  await page.goto("/library");

  // The refresh lands and the card gains its "/ total" half.
  const card = page.getByRole("link", { name: /Finished Show/ });
  await expect(card).toBeVisible();
  await expect(card.getByText("10 / 12 episodes")).toBeVisible();
});

test("a rejected save shows an error toast and rolls back to the button", async ({ page }) => {
  await page.goto("/anime/21");
  await expect(page.getByRole("heading", { name: "Sousou no Frieren", exact: true })).toBeVisible();

  await page.evaluate(() => {
    (window as Window & { __E2E_FAIL_SAVE?: boolean }).__E2E_FAIL_SAVE = true;
  });

  await page.getByRole("button", { name: "Add to Library" }).click();
  await page.getByRole("menuitem", { name: "Plan to Watch" }).click();

  // The failed mutation surfaces an error toast (Phase 20) alongside the
  // in-page error state ...
  await expect(page.locator("[data-sonner-toast]").getByText("mock save failed")).toBeVisible();
  // ... and the optimistic save rolls back to the Add to Library button.
  await expect(page.getByRole("button", { name: "Add to Library" })).toBeVisible();
});

test("a releasing show's + stops at the latest aired episode", async ({ page }) => {
  // Seed the library at 10/12 on a releasing show whose episode 11 hasn't
  // aired (nextAiringEpisode.episode = 11, so the cap is 10 -- Phase 38).
  await page.addInitScript(`
    window.__E2E_LIBRARY = [{
      anilist_id: 22,
      title: "Gekokujou",
      cover_image_path: "covers/22.jpg",
      episode_count: 12,
      season: "FALL",
      year: 2023,
      format: "TV",
      status: "currently-watching",
      episodes_seen: 10,
      saved_at: "2024-01-01T00:00:00.000Z",
      updated_at: "2024-01-01T00:00:00.000Z",
    }];
  `);
  await page.goto("/anime/22");
  await expect(page.getByRole("heading", { name: "Gekokujou", exact: true })).toBeVisible();

  // The + is disabled at the aired cap, and hovering it explains why. The
  // disabled button has pointer-events-none, so the hover lands on the
  // tooltip trigger span wrapping it.
  await expect(page.getByRole("button", { name: "Increase episodes seen" })).toBeDisabled();
  await expect(page.getByText("10 / 12")).toBeVisible();
  await page
    .locator('span[data-slot="tooltip-trigger"]:has(button[aria-label="Increase episodes seen"])')
    .hover();
  await expect(page.getByText("Episode 11 hasn't aired yet")).toBeVisible();

  // The - stays enabled so the count can come back down.
  await expect(page.getByRole("button", { name: "Decrease episodes seen" })).toBeEnabled();
});
