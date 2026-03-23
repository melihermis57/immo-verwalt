import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Kalender", () => {
  test("shows kalender page", async ({ page }) => {
    await page.goto("/kalender");
    await waitForPageLoad(page);
    await expect(page.getByText(/Kalender|Termine/i).first()).toBeVisible();
  });

  test("has month navigation", async ({ page }) => {
    await page.goto("/kalender");
    await waitForPageLoad(page);
    const buttons = page.getByRole("button");
    await expect(buttons.first()).toBeVisible();
  });
});
