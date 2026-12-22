import { expect, test } from "@playwright/test";

test("marketing, templates, builder and login stay within mobile, tablet and desktop viewports", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Responsive viewport matrix runs once in Chromium");
  const viewports = [
    { name: "mobile", width: 390, height: 844 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "desktop", width: 1440, height: 900 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const route of ["/", "/templates", "/builder", "/login"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(
        dimensions.content,
        route + " must not overflow horizontally at " + viewport.name + " width"
      ).toBeLessThanOrEqual(dimensions.viewport + 2);
    }
  }
});
