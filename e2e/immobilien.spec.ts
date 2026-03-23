import { test, expect } from "@playwright/test";
import { uniqueName, waitForPageLoad } from "./helpers/test-utils";

test.describe("Immobilien", () => {
  test("shows immobilien page", async ({ page }) => {
    await page.goto("/immobilien");
    await waitForPageLoad(page);
    await expect(page.getByText(/Immobilien/i).first()).toBeVisible();
  });

  test("has add property button", async ({ page }) => {
    await page.goto("/immobilien");
    await waitForPageLoad(page);
    await expect(page.getByRole("button", { name: /hinzufügen|neue|erstellen/i })).toBeVisible();
  });

  test("can open add property dialog", async ({ page }) => {
    await page.goto("/immobilien");
    await waitForPageLoad(page);
    await page.getByRole("button", { name: /hinzufügen|neue|erstellen/i }).click();
    // Dialog should open with form fields
    await expect(page.getByLabel(/name|bezeichnung/i)).toBeVisible({ timeout: 5000 });
  });
});
