import { test as setup, expect } from "@playwright/test";

const authFile = "e2e/.auth/user.json";

setup("authenticate", async ({ page }) => {
  await page.goto("/login");

  await page.locator("#email").fill(process.env.E2E_USER_EMAIL!);
  await page.locator("#password").fill(process.env.E2E_USER_PASSWORD!);
  await page.getByRole("button", { name: "Anmelden" }).click();

  // Wait for redirect to dashboard
  await page.waitForURL("/", { timeout: 15000 });
  await expect(page.locator("body")).toBeVisible();

  // Save auth state
  await page.context().storageState({ path: authFile });
});
