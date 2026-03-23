import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Dokumente", () => {
  test("shows dokumente page", async ({ page }) => {
    await page.goto("/dokumente");
    await waitForPageLoad(page);
    await expect(page.getByText(/Dokumente/i).first()).toBeVisible();
  });

  test("has upload button", async ({ page }) => {
    await page.goto("/dokumente");
    await waitForPageLoad(page);
    await expect(page.getByRole("button", { name: /hochladen|upload/i })).toBeVisible();
  });
});
