import { test, expect } from "@playwright/test";
import { waitForPageLoad, assertMinFontSize } from "./helpers/test-utils";

const pages = [
  { name: "Dashboard", path: "/" },
  { name: "Immobilien", path: "/immobilien" },
  { name: "Dokumente", path: "/dokumente" },
  { name: "Finanzen", path: "/finanzen" },
  { name: "Kalender", path: "/kalender" },
  { name: "Mieterhöhung", path: "/mieterhohung" },
  { name: "Einstellungen", path: "/einstellungen" },
];

test.describe("Accessibility — WCAG AAA", () => {
  for (const p of pages) {
    test(`${p.name}: minimum font size 16px`, async ({ page }) => {
      await page.goto(p.path);
      await waitForPageLoad(page);
      await assertMinFontSize(page);
    });
  }

  test("navigation buttons meet 44px touch target", async ({ page }) => {
    await page.goto("/");
    await waitForPageLoad(page);
    const navLinks = page.getByRole("navigation").getByRole("link");
    const count = await navLinks.count();
    for (let i = 0; i < count; i++) {
      const box = await navLinks.nth(i).boundingBox();
      if (box) {
        expect(box.height, `Nav link ${i} height`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("all login form inputs have labels", async ({ page }) => {
    await page.goto("/login");
    page.context().clearCookies();
    const inputs = page.locator("input:not([type='hidden'])");
    const count = await inputs.count();
    for (let i = 0; i < count; i++) {
      const input = inputs.nth(i);
      const ariaLabel = await input.getAttribute("aria-label");
      const ariaLabelledby = await input.getAttribute("aria-labelledby");
      const id = await input.getAttribute("id");
      const hasLabel = id ? (await page.locator(`label[for="${id}"]`).count()) > 0 : false;
      expect(ariaLabel || ariaLabelledby || hasLabel, `Input ${i} needs a label`).toBeTruthy();
    }
  });

  test("no horizontal scroll on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await waitForPageLoad(page);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 5);
  });
});
