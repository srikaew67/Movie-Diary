import { expect, test, type Page } from "@playwright/test";

import { TEST_PASSWORD, TEST_USERS } from "../../scripts/seed-test-users";

async function signInAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function createManualEntry(
  page: Page,
  options: {
    title: string;
    year: string;
    genres: string;
    watchedOn: string;
    score: string;
  },
) {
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

  await page.goto("/entries/new");
  await page.getByRole("button", { name: /enter manually/i }).click();
  await page.getByLabel(/movie title/i).fill(options.title);
  await page.getByLabel(/release year/i).fill(options.year);
  await page.getByLabel(/genres/i).fill(options.genres);
  await page.getByLabel(/watched on/i).fill(options.watchedOn);
  await page.getByLabel(/your score numeric input/i).fill(options.score);
  await page.getByRole("button", { name: /save entry/i }).click();

  await expect(page).toHaveURL(/\/entries\/[0-9a-f-]+$/);
  return page.url().split("/entries/")[1] ?? "";
}

test.describe("Timeline Search & Filters E2E", () => {
  test("filters timeline by title (q), genre, and who rated higher (higherBy)", async ({
    browser,
  }) => {
    const suffix = Date.now();
    const dramaTitle = `Filter Drama ${suffix}`;
    const scifiTitle = `Filter SciFi ${suffix}`;

    const ownerContext = await browser.newContext();
    const partnerContext = await browser.newContext();

    try {
      const ownerPage = await ownerContext.newPage();
      await signInAs(ownerPage, TEST_USERS.owner.email);

      const dramaEntryId = await createManualEntry(ownerPage, {
        title: dramaTitle,
        year: "2024",
        genres: "Drama, Romance",
        watchedOn: "2026-12-04",
        score: "9.0",
      });

      const scifiEntryId = await createManualEntry(ownerPage, {
        title: scifiTitle,
        year: "2025",
        genres: "Sci-Fi, Action",
        watchedOn: "2025-11-15",
        score: "6.5",
      });

      // Partner submits contrasting ratings on both entries
      const partnerPage = await partnerContext.newPage();
      await signInAs(partnerPage, TEST_USERS.partner.email);

      await partnerPage.goto(`/entries/${dramaEntryId}`);
      await partnerPage.getByLabel(/your score numeric input/i).fill("7.0");
      await partnerPage.getByRole("button", { name: /save my rating/i }).click();
      await expect(partnerPage.getByText("7.0 / 10")).toBeVisible();

      await partnerPage.goto(`/entries/${scifiEntryId}`);
      await partnerPage.getByLabel(/your score numeric input/i).fill("9.5");
      await partnerPage.getByRole("button", { name: /save my rating/i }).click();
      await expect(partnerPage.getByText("9.5 / 10")).toBeVisible();

      // Owner filters on timeline
      await ownerPage.goto("/");
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(dramaTitle, "i") }),
      ).toBeVisible();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toBeVisible();

      // 1. Filter by title (q)
      await ownerPage.getByLabel(/search movies/i).fill(dramaTitle);
      await ownerPage.getByLabel(/search movies/i).press("Enter");
      await expect(ownerPage).toHaveURL(/q=Filter/);
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(dramaTitle, "i") }),
      ).toBeVisible();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toHaveCount(0);

      await ownerPage.getByRole("button", { name: /clear filters/i }).click();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toBeVisible();

      // 2. Filter by genre
      await ownerPage.getByLabel(/genre/i).selectOption("Sci-Fi");
      await expect(ownerPage).toHaveURL(/genre=Sci-Fi/);
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toBeVisible();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(dramaTitle, "i") }),
      ).toHaveCount(0);

      await ownerPage.getByRole("button", { name: /clear filters/i }).click();

      // 3. Filter by who rated higher (partner -> scifiTitle, me -> dramaTitle)
      await ownerPage.getByLabel(/who rated higher/i).selectOption("partner");
      await expect(ownerPage).toHaveURL(/higherBy=partner/);
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toBeVisible();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(dramaTitle, "i") }),
      ).toHaveCount(0);

      await ownerPage.getByLabel(/who rated higher/i).selectOption("me");
      await expect(ownerPage).toHaveURL(/higherBy=me/);
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(dramaTitle, "i") }),
      ).toBeVisible();
      await expect(
        ownerPage.getByRole("link", { name: new RegExp(scifiTitle, "i") }),
      ).toHaveCount(0);
    } finally {
      await ownerContext.close();
      await partnerContext.close();
    }
  });
});
