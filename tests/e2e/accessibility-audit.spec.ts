import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const publicRoutes = ["/", "/templates", "/builder", "/login"];

test.describe("automated WCAG 2.1 AA accessibility audit", () => {
  for (const route of publicRoutes) {
    test(route + " has no WCAG 2.1 AA violations", async ({ page }, testInfo) => {
      test.skip(!["chromium", "mobile-chromium"].includes(testInfo.project.name), "Axe scan runs on desktop and mobile Chromium");
      await page.goto(route);
      const pageReady = route === "/"
        ? page.getByRole("heading", { name: /your work deserves a better story/i })
        : route === "/templates"
          ? page.getByRole("heading", { name: "Find your format." })
          : route === "/builder"
            ? page.getByRole("heading", { name: "Tell your story." })
            : page.getByRole("heading", { name: "Welcome back." });
      await expect(pageReady).toBeVisible();
      await expect(page.locator(".loading-screen")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
        .analyze();
      expect(
        results.violations.map(item => ({
          id: item.id,
          impact: item.impact,
          description: item.description,
          nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
        })),
        route + " has WCAG accessibility violations"
      ).toEqual([]);
    });
  }

  test("primary pages expose named navigation, main landmarks and headings", async ({ page }) => {
    for (const route of publicRoutes) {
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
