import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("automated WCAG 2.1 AA accessibility audit", () => {
  test("public routes have no serious or critical WCAG violations", async ({ page }, testInfo) => {
    test.skip(!["chromium", "mobile-chromium"].includes(testInfo.project.name), "Axe scan runs on desktop and mobile Chromium");
    for (const route of ["/", "/templates", "/builder", "/login"]) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
        .analyze();
      const blocking = results.violations.filter(item => item.impact === "critical" || item.impact === "serious");
      expect(
        blocking.map(item => ({
          id: item.id,
          impact: item.impact,
          description: item.description,
          nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
        })),
        route + " has serious or critical accessibility violations"
      ).toEqual([]);
    }
  });

  test("primary pages expose named navigation, main landmarks and headings", async ({ page }) => {
    for (const route of ["/", "/templates", "/builder", "/login"]) {
      await page.goto(route);
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.locator("h1").first()).toBeVisible();
      const unnamedButtons = await page.getByRole("button").evaluateAll(buttons =>
        buttons.filter(button => {
          const el = button as HTMLButtonElement;
          return !el.innerText.trim() && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby");
        }).length
      );
      expect(unnamedButtons, route + " has unnamed buttons").toBe(0);
    }
  });
});
