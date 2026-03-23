import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Mieterhöhung", () => {
  test("shows mieterhohung page", async ({ page }) => {
    await page.goto("/mieterhohung");
    await waitForPageLoad(page);
    await expect(page.getByText(/Mieterhöhung/i).first()).toBeVisible();
  });

  test("has wizard trigger button", async ({ page }) => {
    await page.goto("/mieterhohung");
    await waitForPageLoad(page);
    await expect(
      page.getByRole("button", { name: /Mieterhöhung berechnen/i })
    ).toBeVisible();
  });

  test("wizard opens on click", async ({ page }) => {
    await page.goto("/mieterhohung");
    await waitForPageLoad(page);
    await page.getByRole("button", { name: /Mieterhöhung berechnen/i }).click();
    await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 });
  });

  test("shows legal info section", async ({ page }) => {
    await page.goto("/mieterhohung");
    await waitForPageLoad(page);
    await expect(page.getByText(/Rechtliche Hinweise/i)).toBeVisible();
  });
});
