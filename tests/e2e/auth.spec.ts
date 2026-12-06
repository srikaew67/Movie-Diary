import { expect, test } from "@playwright/test";

const TEST_PASSWORD = "MovieDiary-Test-2026!";

test.describe("Auth flow & route protection", () => {
  test("redirects unauthenticated user from / to /login with no sign-up link", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /sign up|register|create account/i }),
    ).toHaveCount(0);
  });

  test("rejects authenticated stranger not in allowed_users", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("stranger@moviediary.test");
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toBeVisible();

    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("signs in allowed user to / and signs out back to /login", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("owner@moviediary.test");
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByText(
        "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      ),
    ).toBeVisible();

    await page.getByRole("button", { name: /profile menu/i }).click();
    await page.getByRole("menuitem", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });
});
