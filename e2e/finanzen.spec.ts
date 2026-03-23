import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Finanzen", () => {
  test("shows finanzen page", async ({ page }) => {
    await page.goto("/finanzen");
    await waitForPageLoad(page);
    await expect(page.getByText(/Finanzen|Ausgaben/i).first()).toBeVisible();
  });

  test("has month selector buttons", async ({ page }) => {
    await page.goto("/finanzen");
    await waitForPageLoad(page);
    await expect(page.getByRole("button").first()).toBeVisible();
  });
});
