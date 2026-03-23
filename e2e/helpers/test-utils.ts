import { Page, expect } from "@playwright/test";

/** Generate unique test name to avoid collisions */
export function uniqueName(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Wait for page to be fully loaded (no pending network) */
export async function waitForPageLoad(page: Page) {
  await page.waitForLoadState("networkidle");
}

/** Assert minimum touch target size (48px) */
export async function assertTouchTarget(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  expect(box).toBeTruthy();
  expect(box!.width).toBeGreaterThanOrEqual(48);
  expect(box!.height).toBeGreaterThanOrEqual(48);
}

/** Assert no text smaller than 16px on page */
export async function assertMinFontSize(page: Page) {
  const smallText = await page.evaluate(() => {
    const elements = document.querySelectorAll("*");
    const violations: string[] = [];
    elements.forEach((el) => {
      const style = window.getComputedStyle(el);
      const fontSize = parseFloat(style.fontSize);
      if (fontSize < 15.5 && el.textContent?.trim() && el.children.length === 0) {
        violations.push(
          `${el.tagName}.${el.className}: ${fontSize}px - "${el.textContent?.slice(0, 30)}"`
        );
      }
    });
    return violations;
  });
  expect(
    smallText,
    `Found ${smallText.length} elements with font < 16px:\n${smallText.join("\n")}`
  ).toHaveLength(0);
}
