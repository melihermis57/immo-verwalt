import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    // Skip onboarding for new users with no properties
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("onboarding_completed", "true"));
  });

  test("loads without error", async ({ page }) => {
    await page.goto("/");
    await waitForPageLoad(page);
    await expect(page.locator("body")).toBeVisible();
  });

  test("shows navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation")).toBeVisible();
  });

  test("navigates to immobilien via nav", async ({ page }) => {
    await page.goto("/");
    await waitForPageLoad(page);
    await page.getByRole("link", { name: /immobilien/i }).click();
    await expect(page).toHaveURL(/\/immobilien/);
  });

  test("navigates to finanzen via nav", async ({ page }) => {
    await page.goto("/");
    await waitForPageLoad(page);
    await page.getByRole("link", { name: /finanzen/i }).click();
    await expect(page).toHaveURL(/\/finanzen/);
  });
});
