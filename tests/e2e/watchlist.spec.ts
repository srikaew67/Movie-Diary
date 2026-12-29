import { expect, test, type Page } from "@playwright/test";

import { TEST_PASSWORD, TEST_USERS } from "../../scripts/seed-test-users";

async function signInAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("Watchlist & One-Tap Mark as Watched E2E Flow", () => {
  test("add movie to watchlist -> verify added_by badge -> click Mark as watched -> submit entry -> removed from watchlist and appears in timeline", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const movieTitle = `Past Lives ${uniqueSuffix}`;
    const watchlistNote = `Cozy Sunday screening ${uniqueSuffix}`;

    await signInAs(page, TEST_USERS.owner.email);

    await page.route("**/api/tmdb/search*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          results: [
            {
              tmdbId: 666277 + (uniqueSuffix % 10000),
              title: movieTitle,
              originalTitle: "Past Lives",
              year: 2023,
              genres: ["Drama", "Romance"],
              runtimeMin: 106,
              overview: "Nora and Hae Sung reunite in New York.",
              posterPath: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
            },
          ],
        }),
      });
    });

    await page.goto("/watchlist");
    await page.getByLabel(/search tmdb movies/i).fill("Past Lives");
    await page.getByRole("button", { name: /^search$/i }).click();

    const searchResult = page.getByRole("button", {
      name: new RegExp(movieTitle, "i"),
    });
    await expect(searchResult).toBeVisible();
    await searchResult.click();

    await page.getByLabel(/why watch this/i).fill(watchlistNote);
    await page.getByRole("button", { name: /add to watchlist/i }).click();

    const card = page
      .locator("[data-testid='watchlist-card']")
      .filter({ hasText: movieTitle });
    await expect(card).toBeVisible();
    await expect(card).toContainText(/added by/i);
    await expect(card).toContainText(watchlistNote);

    await card.click({ position: { x: 40, y: 40 } });
    const details = page.getByRole("dialog", { name: movieTitle });
    await expect(details).toBeVisible();
    await details.getByRole("link", { name: /mark as watched/i }).click();
    await expect(page).toHaveURL(/\/entries\/new\?movieId=.*&watchlistId=/);
    await expect(page.getByText(movieTitle)).toBeVisible();

    await page.getByLabel(/watched on/i).fill("2026-12-04");
    await page.getByLabel(/your score numeric input/i).fill("4.5");
    await page.getByRole("button", { name: /save entry/i }).click();

    await expect(page).toHaveURL(/\/entries\/[0-9a-f-]+$/);

    await page.goto("/watchlist");
    await expect(
      page
        .locator("[data-testid='watchlist-card']")
        .filter({ hasText: movieTitle }),
    ).toHaveCount(0);

    await page.goto("/");
    await expect(
      page.getByRole("link", { name: new RegExp(movieTitle, "i") }),
    ).toBeVisible();
  });

  test("rejects mismatched movieId and watchlistId URL without creating an orphaned entry", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const movieATitle = `Watchlist Target ${uniqueSuffix}`;
    const movieBTitle = `Different Movie ${uniqueSuffix}`;

    await signInAs(page, TEST_USERS.owner.email);

    await page.route("**/api/tmdb/search*", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: "TMDB unavailable",
          fallbackToManual: true,
        }),
      });
    });

    // Create Movie B via normal entry so we have a valid second movieId
    await page.goto("/entries/new");
    await page.getByRole("button", { name: /enter manually/i }).click();
    await page.getByLabel(/movie title/i).fill(movieBTitle);
    await page.getByLabel(/release year/i).fill("2024");
    await page.getByLabel(/watched on/i).fill("2026-12-01");
    await page.getByRole("button", { name: /save entry/i }).click();
    await expect(page).toHaveURL(/\/entries\/[0-9a-f-]+$/);
    const rewatchHref = await page
      .getByRole("link", { name: /save a rewatch/i })
      .getAttribute("href");
    const movieBId = new URL(
      rewatchHref ?? "/entries/new",
      "http://localhost",
    ).searchParams.get("movieId");
    expect(movieBId).toBeTruthy();

    // Add Movie A to watchlist manually
    await page.goto("/watchlist");
    await page.getByRole("button", { name: /enter manually/i }).click();
    await page.getByLabel(/movie title/i).fill(movieATitle);
    await page.getByRole("button", { name: /add to watchlist/i }).click();

    const card = page
      .locator("[data-testid='watchlist-card']")
      .filter({ hasText: movieATitle });
    await expect(card).toBeVisible();
    await card.click({ position: { x: 40, y: 40 } });
    const details = page.getByRole("dialog", { name: movieATitle });
    const markHref = await details
      .getByRole("link", { name: /mark as watched/i })
      .getAttribute("href");
    const watchlistId = new URL(
      markHref ?? "/entries/new",
      "http://localhost",
    ).searchParams.get("watchlistId");
    expect(watchlistId).toBeTruthy();

    // Visit mismatched movieBId + watchlistId (belongs to Movie A)
    await page.goto(
      `/entries/new?movieId=${movieBId}&watchlistId=${watchlistId}`,
    );
    await page.getByLabel(/watched on/i).fill("2026-12-05");
    await page.getByRole("button", { name: /save entry/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /watchlist/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/entries\/new\?/);

    // Watchlist item for Movie A must still be active
    await page.goto("/watchlist");
    await expect(
      page
        .locator("[data-testid='watchlist-card']")
        .filter({ hasText: movieATitle }),
    ).toBeVisible();
  });
});
