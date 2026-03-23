import { test, expect } from "@playwright/test";
import { waitForPageLoad } from "./helpers/test-utils";

test.describe("Einstellungen", () => {
  test("shows settings page", async ({ page }) => {
    await page.goto("/einstellungen");
    await waitForPageLoad(page);
    await expect(page.getByText(/Einstellungen|Profil/i).first()).toBeVisible();
  });

  test("shows user info section", async ({ page }) => {
    await page.goto("/einstellungen");
    await waitForPageLoad(page);
    // Check for email or any user-related content
    await expect(page.getByText(/E-Mail|Konto|Mitglied/i).first()).toBeVisible();
  });

  test("has logout button", async ({ page }) => {
    await page.goto("/einstellungen");
    await expect(page.getByRole("button", { name: /abmelden|logout/i })).toBeVisible();
  });
});
