import { expect, test, type Page } from "@playwright/test";

import { TEST_PASSWORD, TEST_USERS } from "../../scripts/seed-test-users";

async function signInAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("Core Diary E2E Flow", () => {
  test("add entry via mocked TMDB -> appears in timeline -> edit own rating -> cannot edit partner rating", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const movieTitle = `In the Mood for Love ${uniqueSuffix}`;

    await signInAs(page, TEST_USERS.owner.email);

    await page.route("**/api/tmdb/search*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          results: [
            {
              tmdbId: 843000 + (uniqueSuffix % 10000),
              title: movieTitle,
              originalTitle: "花樣年華",
              year: 2000,
              genres: ["Drama", "Romance"],
              runtimeMin: 98,
              overview: "Two neighbors form an intimate bond in 1962 Hong Kong.",
              posterPath: "/iYypPT4bhqXfq1b6EnmxvRt6b2Y.jpg",
            },
          ],
        }),
      });
    });

    await page.goto("/entries/new");
    await page.getByLabel(/search tmdb movies/i).fill("In the Mood for Love");
    await page.getByRole("button", { name: /^search$/i }).click();

    const resultButton = page.getByRole("button", {
      name: new RegExp(movieTitle, "i"),
    });
    await expect(resultButton).toBeVisible();
    await resultButton.click();

    await page.getByLabel(/watched on/i).fill("2026-12-04");
    await page.getByLabel(/where/i).fill("Living room");
    await page.getByLabel(/occasion/i).fill("Friday film night");
    await page
      .getByLabel(/shared memory/i)
      .fill("Shared jasmine tea during the final scene.");

    await page.getByLabel(/your score numeric input/i).fill("4.0");
    await page.getByLabel(/your personal note/i).fill("Initial thought.");
    await page.getByRole("button", { name: /save entry/i }).click();

    await expect(page).toHaveURL(/\/entries\/[0-9a-f-]+$/);
    const entryUrl = page.url();
    const entryId = entryUrl.split("/entries/")[1] ?? "";

    // Return to timeline and verify Month/Year grouping + entry card
    await page.getByRole("link", { name: /back to diary/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", { name: "December 2026" }),
    ).toBeVisible();

    const entryCardLink = page.getByRole("link", {
      name: new RegExp(movieTitle, "i"),
    });
    await expect(entryCardLink).toBeVisible();
    await expect(entryCardLink).toHaveAttribute("href", `/entries/${entryId}?timeline=`);

    // Verify grid/list toggle updates URL and keeps entry visible
    await page.getByRole("link", { name: /list view/i }).click();
    await expect(page).toHaveURL(/\?.*view=list/);
    await expect(
      page.getByRole("link", { name: new RegExp(movieTitle, "i") }),
    ).toBeVisible();

    // Edit the entry through the normal form before updating the rating.
    await page.getByRole("link", { name: new RegExp(movieTitle, "i") }).click();
    await expect(page).toHaveURL(new RegExp(`/entries/${entryId}[?]timeline=`));
    await page.getByRole("link", { name: /back to diary/i }).click();
    await expect(page).toHaveURL(new RegExp(`view=list.*#entry-${entryId}$`));
    await expect(entryCardLink).toBeInViewport();
    await entryCardLink.click();
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/entries/${entryId}/edit$`));
    await page.getByLabel("Where", { exact: true }).fill("Cinema lobby");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(entryUrl);
    await expect(page.getByText("Cinema lobby", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /edit my rating/i }).click();
    await page.getByLabel(/your score numeric input/i).fill("4.5");
    await page
      .getByLabel(/your personal note/i)
      .fill("Even better on reflection.");
    await page.getByRole("button", { name: /update my rating/i }).click();

    await expect(page.getByText("4.5 / 5")).toBeVisible();
    await page.reload();
    await expect(page.getByText("4.5 / 5")).toBeVisible();
    await expect(page.getByText("Even better on reflection.")).toBeVisible();

    // Verify partner rating card is strictly read-only (no edit controls)
    const ratingsSection = page.getByRole("region", { name: "Ratings" });
    await expect(ratingsSection).toBeVisible();
    await expect(
      page.getByRole("button", { name: /edit partner/i }),
    ).toHaveCount(0);
    await expect(
      page.locator("input[name*='partner'], textarea[name*='partner']"),
    ).toHaveCount(0);
  });

  test("falls back cleanly to manual movie entry when /api/tmdb/search returns 503", async ({
    page,
  }) => {
    const manualTitle = `Local Indie Screening ${Date.now()}`;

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

    await page.goto("/entries/new");
    await page.getByLabel(/search tmdb movies/i).fill(manualTitle);
    await page.getByRole("button", { name: /^search$/i }).click();

    await expect(page.getByRole("status")).toContainText(/unavailable/i);
    await expect(page.getByLabel(/movie title/i)).toHaveValue(manualTitle);

    await page.getByLabel(/release year/i).fill("2025");
    await page.getByLabel(/watched on/i).fill("2026-11-18");
    await page.getByRole("button", { name: /save entry/i }).click();

    await expect(page).toHaveURL(/\/entries\/[0-9a-f-]+$/);
    await page.getByRole("link", { name: /back to diary/i }).click();
    await expect(
      page.getByRole("heading", { name: "November 2026" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: new RegExp(manualTitle, "i") }),
    ).toBeVisible();
  });

  test("hides partner rating on blind-rated entry until current user submits their own rating", async ({
    browser,
  }) => {
    const blindTitle = `Blind Screening ${Date.now()}`;
    const partnerNote = `Secret partner thoughts ${Date.now()}`;

    const partnerContext = await browser.newContext();
    const ownerContext = await browser.newContext();

    try {
      const partnerPage = await partnerContext.newPage();
      await signInAs(partnerPage, TEST_USERS.partner.email);

      await partnerPage.route("**/api/tmdb/search*", async (route) => {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "TMDB unavailable",
            fallbackToManual: true,
          }),
        });
      });

      await partnerPage.goto("/entries/new");
      await partnerPage.getByRole("button", { name: /enter manually/i }).click();
      await partnerPage.getByLabel(/movie title/i).fill(blindTitle);
      await partnerPage.getByLabel(/watched on/i).fill("2026-12-03");
      await partnerPage.getByLabel(/blind rating/i).check();
      await partnerPage.getByLabel(/your score numeric input/i).fill("4.5");
      await partnerPage.getByLabel(/your personal note/i).fill(partnerNote);
      await partnerPage.getByRole("button", { name: /save entry/i }).click();

      await expect(partnerPage).toHaveURL(/\/entries\/[0-9a-f-]+$/);
      const entryId = partnerPage.url().split("/entries/")[1] ?? "";

      // Owner logs in and views timeline & detail before rating
      const ownerPage = await ownerContext.newPage();
      await signInAs(ownerPage, TEST_USERS.owner.email);

      const timelineCard = ownerPage.getByRole("link", {
        name: new RegExp(blindTitle, "i"),
      });
      await expect(timelineCard).toBeVisible();
      await expect(timelineCard).toContainText(/hidden/i);
      await expect(timelineCard).not.toContainText("4.5");

      await timelineCard.click();
      await expect(ownerPage).toHaveURL(new RegExp(`/entries/${entryId}[?]timeline=$`));

      await expect(
        ownerPage.getByText(/hidden until you submit your own rating/i),
      ).toBeVisible();
      await expect(ownerPage.getByText(partnerNote)).toHaveCount(0);
      await expect(ownerPage.getByText("4.5")).toHaveCount(0);

      // Owner submits rating -> partner's rating and note are revealed
      await ownerPage.getByLabel(/your score numeric input/i).fill("4.0");
      await ownerPage
        .getByLabel(/your personal note/i)
        .fill("Owner reveal note.");
      await ownerPage.getByRole("button", { name: /save my rating/i }).click();

      await expect(ownerPage.getByText("4.5 / 5")).toBeVisible();
      await expect(ownerPage.getByText(partnerNote)).toBeVisible();
    } finally {
      await partnerContext.close();
      await ownerContext.close();
    }
  });
});
