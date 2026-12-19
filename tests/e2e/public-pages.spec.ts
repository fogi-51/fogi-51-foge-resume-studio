import { expect, test } from "@playwright/test";

test.describe("public marketing and template experience", () => {
  test("homepage renders the primary value proposition and navigation", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /your work deserves a better story/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /explore templates/i }).first()).toBeVisible();
    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    }
    await expect(page.getByRole("link", { name: /open studio/i })).toBeVisible();
  });

  test("mobile navigation exposes and toggles its expanded state", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "Mobile viewport only");
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Toggle navigation" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#primary-navigation")).toBeVisible();
  });

  test("template gallery displays all six layouts and filters categories", async ({ page }) => {
    await page.goto("/templates");
    for (const name of ["Atlas", "Meridian", "Vertex", "Folio", "Mono", "Column"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    await page.getByRole("button", { name: "Technical" }).click();
    await expect(page.getByRole("heading", { name: "Vertex", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Atlas", exact: true })).toHaveCount(0);
  });

  test("private workspace redirects unauthenticated visitors to sign in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === "/dashboard");
    await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  });
});
