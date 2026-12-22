import { expect, test } from "@playwright/test";

test("captures print-layout review images for all six A4 resume templates", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Print review images are captured in Chromium");
  await page.goto("/builder");
  await page.getByLabel("Full name").fill("FOGE Visual Review Candidate");
  await page.getByLabel("Professional title").fill("Senior Systems Engineer");
  await page.getByLabel("Professional summary").fill("A concise professional summary used to inspect typography, spacing, hierarchy and page width in the printed resume.");
  await page.getByLabel("Email").fill("review@example.com").catch(() => undefined);
  await page.emulateMedia({ media: "print" });

  for (const templateId of ["atlas", "meridian", "vertex", "folio", "mono", "column"]) {
    await page.emulateMedia({ media: "screen" });
    await page.getByLabel("Resume template").selectOption(templateId);
    const preview = page.locator(".resume-live");
    await expect(preview).toHaveClass(new RegExp("template-" + templateId));
    await expect(preview.locator(".live-header h1")).toHaveText("FOGE Visual Review Candidate");
    await page.emulateMedia({ media: "print" });
    await expect(preview).toBeVisible();
    await preview.screenshot({ path: testInfo.outputPath("pdf-review-" + templateId + ".png") });
    const dimensions = await preview.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(dimensions.width, templateId + " print canvas width").toBeGreaterThan(793);
    expect(dimensions.width, templateId + " print canvas width").toBeLessThan(795);
    expect(dimensions.height, templateId + " print canvas height").toBeGreaterThan(100);
  }
});
