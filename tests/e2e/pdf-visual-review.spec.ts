import { expect, test } from "@playwright/test";

test("captures print-layout review images for all six A4 resume templates", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Print review images are captured in Chromium");
  await page.goto("/builder");
  await page.getByLabel("Full name").fill("FOGE Visual Review Candidate");
  await page.getByLabel("Professional title").fill("Senior Systems Engineer");
  await page.getByLabel("Email").fill("candidate@example.com");
  await page.getByLabel("Phone").fill("+1 555 010 2040");
  await page.getByLabel("Location").fill("New York, USA");
  await page.getByLabel("Professional summary").fill("A results-focused professional with a track record of delivering reliable systems, improving operational efficiency and translating complex requirements into measurable business outcomes. Experienced in cross-functional collaboration, technical documentation and continuous improvement.");
  await page.getByLabel("Experience entry 1").fill("Senior Systems Engineer · Northstar Technologies\n2022 — Present\nDesigned resilient infrastructure and automation workflows, reducing recurring incidents by 35%.\nLed cross-functional delivery for platform upgrades and documented operational runbooks.\nImproved monitoring coverage and reduced mean time to recovery by 28%.");
  await page.getByLabel("Education entry 1").fill("BSc Computer Science · State University\n2017 — 2020\nFocused on software engineering, databases and distributed systems.");
  await page.getByRole("textbox", { name: "Skills" }).fill("Systems Architecture, Linux, Cloud Infrastructure, Automation, Python, TypeScript, Incident Management, Technical Leadership");
  for (let index = 2; index <= 6; index++) {
    await page.getByRole("button", { name: /Add another position/ }).click();
    await page.getByLabel("Experience entry " + index).fill(
      "Platform Engineering Lead · FOGE Systems\n202" + (7 - index) + " — Present\nDelivered a measurable infrastructure improvement across distributed services, improving reliability and reducing operational overhead.\nPartnered with product, security and engineering teams to plan and execute high-impact technical initiatives.\nCreated automation, monitoring and documentation that improved service quality and accelerated incident response."
    );
  }

  for (const templateId of ["atlas", "meridian", "vertex", "folio", "mono", "column"]) {
    await page.emulateMedia({ media: "screen" });
    await page.getByLabel("Resume template").selectOption(templateId);
    const preview = page.locator(".resume-live");
    await expect(preview).toHaveClass(new RegExp("template-" + templateId));
    await expect(preview.locator(".live-header h1")).toHaveText("FOGE Visual Review Candidate");
    await expect(preview.getByText(/Northstar Technologies/)).toBeVisible();
    await expect(preview.getByText(/State University/)).toBeVisible();
    await expect(preview.getByText(/Systems Architecture/)).toBeVisible();

    if (templateId === "folio") {
      const profileWidth = await preview.locator(".resume-section-summary p").evaluate(element => element.getBoundingClientRect().width);
      expect(profileWidth, "Folio profile text should not collapse into a narrow column").toBeGreaterThan(150);
    }
    if (templateId === "column") {
      const alignment = await preview.evaluate(element => {
        const sidebarWidth = Number.parseFloat(getComputedStyle(element, "::before").width);
        const summary = element.querySelector(".resume-section-summary p");
        return {
          sidebarEdge: element.getBoundingClientRect().left + sidebarWidth,
          summaryTextLeft: summary?.getBoundingClientRect().left ?? 0,
        };
      });
      expect(alignment.summaryTextLeft, "Column summary text should start outside the sidebar").toBeGreaterThanOrEqual(alignment.sidebarEdge - 1);
    }

    await page.emulateMedia({ media: "print" });
    await expect(preview).toBeVisible();
    await preview.screenshot({ path: testInfo.outputPath("pdf-review-" + templateId + ".png") });
    const pdfBytes = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    const pdfText = pdfBytes.toString("latin1");
    const pageCount = (pdfText.match(/\/Type\s*\/Page\b/g) || []).length;
    expect(pageCount, templateId + " should paginate long-form resume content").toBeGreaterThan(1);
    await testInfo.attach("resume-" + templateId + ".pdf", {
      body: pdfBytes,
      contentType: "application/pdf",
    });
    const dimensions = await preview.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(dimensions.width, templateId + " print canvas width").toBeGreaterThan(793);
    expect(dimensions.width, templateId + " print canvas width").toBeLessThan(795);
    expect(dimensions.height, templateId + " print canvas height").toBeGreaterThan(100);
    expect(dimensions.width / 794, templateId + " A4 width ratio").toBeGreaterThan(0.99);
    expect(dimensions.width / 794, templateId + " A4 width ratio").toBeLessThan(1.01);
  }
});
