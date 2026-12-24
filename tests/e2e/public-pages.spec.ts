import { expect, test } from "@playwright/test";
import { analyzeATS } from "../../lib/ats";
import { extractAIOutput } from "../../lib/ai-gateway";
import { getVisibleLocalResumes, mergeCloudAndLocalResumes, removeLocalResume, toResumeUpsertRows, upsertLocalResume } from "../../lib/resume-sync";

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

  test("beta pricing disables paid checkout and explains test-only content", async ({ page }) => {
    await page.route("**/api/subscription/config", route => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ betaMode: true, paidCheckoutEnabled: false, aiWriterEnabled: false }),
    }));
    await page.goto("/");
    const paidButtons = page.getByRole("button", { name: "Available after beta" });
    await expect(paidButtons).toHaveCount(2);
    await expect(paidButtons.first()).toBeDisabled();
    await expect(page.getByText(/testers should use sample content only/i)).toBeVisible();
  });

  test("beta template library unlocks all designs without upgrade actions", async ({ page }) => {
    await page.route("**/api/subscription/entitlement", route => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tier: "premium", hasPlan: true, status: "beta",
        allowedTemplateIds: ["atlas","meridian","vertex","folio","mono","column","nova","horizon","slate","swiss","elevate","techpro","editorial","verdant","clarity","monarch","prestige","canvas","global","vogue","prism","sterling","scholar","impact"],
        totalTemplates: 24, subscriptionId: null, cancelAtCycleEnd: false, betaAccess: true,
      }),
    }));
    await page.goto("/templates");
    await expect(page.getByText("Beta access: all 24 templates are unlocked.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Get Pro" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Get Premium" })).toHaveCount(0);
  });

  test("template gallery displays all 24 layouts and filters categories", async ({ page }) => {
    await page.goto("/templates");
    for (const name of ["Atlas", "Meridian", "Vertex", "Folio", "Mono", "Column", "Nova", "Horizon", "Slate", "Swiss", "Elevate", "TechPro", "Editorial", "Verdant", "Clarity", "Monarch", "Prestige", "Canvas", "Global", "Vogue", "Prism", "Sterling", "Scholar", "Impact"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    await page.getByRole("button", { name: "Technical" }).click();
    await expect(page.getByRole("heading", { name: "Vertex", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Atlas", exact: true })).toHaveCount(0);
  });


  test("Column template keeps experience in the main column and education in the sidebar", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop Column layout only");
    await page.goto("/builder?template=column");
    await page.getByLabel("Professional summary").fill("Builds reliable systems and improves service delivery.");
    await page.getByLabel("Experience entry 1").fill("Senior Engineer · FOGE\n2022 — Present\nImproved reliability and reduced incident volume.");
    await page.getByLabel("Education entry 1").fill("BSc Computer Science · State University\n2020");
    await page.getByRole("textbox", { name: "Skills", exact: true }).fill("Systems design, automation, Linux");

    const experience = page.locator(".resume-live .resume-section-experience");
    const education = page.locator(".resume-live .resume-section-education");
    await expect(experience).toBeVisible();
    await expect(education).toBeVisible();
    // Read all rectangles in one browser evaluation. Calling locator.boundingBox()
    // one-by-one scrolls focused elements into view and makes their viewport-relative
    // coordinates incomparable.
    const boxes = await page.locator(".resume-live").evaluate(resume => {
      const rect = (selector: string) => {
        const element = resume.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        header: rect(".live-header"),
        summary: rect(".resume-section-summary"),
        experience: rect(".resume-section-experience"),
        education: rect(".resume-section-education"),
      };
    });
    expect(boxes.header).not.toBeNull();
    expect(boxes.summary).not.toBeNull();
    expect(boxes.experience).not.toBeNull();
    expect(boxes.education).not.toBeNull();
    expect(boxes.summary!.y).toBeGreaterThanOrEqual(boxes.header!.y + boxes.header!.height - 1);
    expect(boxes.experience!.y).toBeGreaterThanOrEqual(boxes.summary!.y + boxes.summary!.height - 1);
    expect(boxes.experience!.width).toBeGreaterThan(boxes.education!.width);
    expect(boxes.experience!.x).toBeGreaterThan(boxes.education!.x);
  });

  test("Column template stacks its sidebar and main content on mobile", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "Mobile Column layout only");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder?template=column");
    await page.getByLabel("Professional summary").fill("Builds reliable systems and improves service delivery.");
    await page.getByLabel("Experience entry 1").fill("Senior Engineer · FOGE\n2022 — Present\nImproved reliability and reduced incident volume.");
    await page.getByLabel("Education entry 1").fill("BSc Computer Science · State University\n2020");
    await page.getByRole("textbox", { name: "Skills", exact: true }).fill("Systems design, automation, Linux");

    const resume = page.locator(".resume-live");
    const boxes = await resume.evaluate(element => {
      const selectors = [
        ".resume-section-summary",
        ".resume-section-experience",
        ".resume-section-education",
        ".resume-section-skills",
        ".resume-footer-mark",
      ];
      return selectors.map(selector => {
        const child = element.querySelector<HTMLElement>(selector);
        if (!child) return null;
        const { y, height } = child.getBoundingClientRect();
        return { y, height };
      });
    });
    for (const box of boxes) expect(box).not.toBeNull();
    for (let index = 1; index < boxes.length; index++) {
      expect(boxes[index]!.y).toBeGreaterThanOrEqual(boxes[index - 1]!.y + boxes[index - 1]!.height - 1);
    }
    const dimensions = await resume.evaluate(element => ({ width: element.clientWidth, scrollWidth: element.scrollWidth }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width + 1);
  });

  test("all public routes render directly without authentication", async ({ page }) => {
    for (const route of ["/", "/templates", "/builder", "/login", "/beta"]) {
      const response = await page.goto(route);
      expect(response?.status(), route + " HTTP status").toBeLessThan(400);
      const headers = await response?.allHeaders();
      expect(headers?.["x-content-type-options"]).toBe("nosniff");
      expect(headers?.["x-frame-options"]).toBe("DENY");
      expect(headers?.["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      await expect(page.locator("body")).toBeVisible();
      await expect(page.locator("body")).not.toContainText("Application error");
    }
  });

  test("every private workspace route redirects guests to sign in", async ({ page }) => {
    const protectedRoutes = [
      "/dashboard",
      "/jobs",
      "/interview",
      "/career",
      "/cover-letters",
      "/ats",
      "/ai-writer",
      "/reset-password",
    ];

    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(url =>
        url.pathname === "/login" && url.searchParams.get("next") === route
      );
      await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    }
  });

  test("private workspace redirects unauthenticated visitors to sign in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === "/dashboard");
    await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  });
});

test.describe("resume builder workflow", () => {
  test("updates the live preview, supports repeatable entries, and autosaves a local draft", async ({ page }) => {
    await page.goto("/builder");
    await expect(page.getByRole("heading", { name: "Tell your story." })).toBeVisible();

    await page.getByLabel("Full name").fill("Ada Lovelace");
    await page.getByLabel("Professional title").fill("Analytical Engineer");
    await page.getByLabel("Professional summary").fill("Builds reliable systems and turns complex problems into clear solutions.");

    const preview = page.locator(".resume-live");
    await expect(preview.locator(".live-header h1")).toHaveText("Ada Lovelace");
    await expect(preview.locator(".live-header h2")).toHaveText("Analytical Engineer");
    await expect(preview.getByText("Builds reliable systems and turns complex problems into clear solutions.")).toBeVisible();

    await page.getByRole("button", { name: /add another position/i }).click();
    await expect(page.getByPlaceholder(/job title · company/i)).toHaveCount(2);
    await page.getByPlaceholder(/job title · company/i).nth(1).fill("Senior Engineer · Difference Engine\n1842 — 1843\nDesigned a mechanical computing concept.");
    await expect(preview.getByText(/Senior Engineer · Difference Engine/)).toBeVisible();

    await page.getByLabel("Resume template").selectOption("meridian");
    await expect(preview).toHaveClass(/template-meridian/);

    await expect(page.getByText("Saved on this device")).toBeVisible({ timeout: 10000 });
    const saved = await page.evaluate(() => {
      const records = JSON.parse(localStorage.getItem("foge-resumes") || "[]");
      return records.some((record: { data?: { name?: string }; template?: string }) =>
        record.data?.name === "Ada Lovelace" && record.template === "meridian"
      );
    });
    expect(saved).toBe(true);
  });

  test("restores a saved local draft and selected template after a full page reload", async ({ page }) => {
    await page.goto("/builder");
    await page.getByLabel("Full name").fill("Katherine Johnson");
    await page.getByLabel("Professional title").fill("Aerospace Mathematician");
    await page.getByLabel("Professional summary").fill("Applied mathematics to complex flight and orbital calculations.");
    await page.getByLabel("Resume template").selectOption("vertex");
    await expect(page.getByText("Saved on this device")).toBeVisible({ timeout: 10000 });

    const savedId = await page.evaluate(() => {
      const records = JSON.parse(localStorage.getItem("foge-resumes") || "[]");
      const record = records.find((item: { data?: { name?: string } }) => item.data?.name === "Katherine Johnson");
      return record?.id as string | undefined;
    });
    expect(savedId).toBeTruthy();

    await page.goto("/builder?id=" + encodeURIComponent(savedId!) + "&template=vertex");
    await expect(page.getByLabel("Full name")).toHaveValue("Katherine Johnson");
    await expect(page.getByLabel("Professional title")).toHaveValue("Aerospace Mathematician");
    await expect(page.getByLabel("Professional summary")).toHaveValue("Applied mathematics to complex flight and orbital calculations.");
    await expect(page.getByLabel("Resume template")).toHaveValue("vertex");
    await expect(page.locator(".resume-live")).toHaveClass(/template-vertex/);
  });

  test("recovers safely when browser draft storage contains malformed JSON", async ({ page }) => {
    await page.goto("/builder");
    await page.evaluate(() => localStorage.setItem("foge-resumes", "{not valid json"));
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tell your story." })).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("");
    await page.getByLabel("Full name").fill("Safe Recovery Check");
    await expect(page.locator(".resume-live .live-header h1")).toHaveText("Safe Recovery Check");
  });

  test("section visibility controls update the printable resume preview", async ({ page }) => {
    await page.goto("/builder");
    await page.getByLabel("Full name").fill("Grace Hopper");
    await page.getByLabel("Professional summary").fill("Compiler pioneer and computer scientist.");
    const preview = page.locator(".resume-live");
    await expect(preview.getByText("Compiler pioneer and computer scientist.")).toBeVisible();

    await page.getByRole("button", { name: "Hide" }).first().click();
    await expect(preview.getByText("Compiler pioneer and computer scientist.")).toHaveCount(0);

    await page.getByRole("button", { name: "Show" }).first().click();
    await expect(preview.getByText("Compiler pioneer and computer scientist.")).toBeVisible();
  });
});

test("all 24 resume templates render live preview layouts and export to PDF", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes("firefox") || testInfo.project.name.includes("webkit"), "PDF generation is Chromium-only in Playwright");
  const templateIds = ["atlas", "meridian", "vertex", "folio", "mono", "column", "nova", "horizon", "slate", "swiss", "elevate", "techpro", "editorial", "verdant", "clarity", "monarch", "prestige", "canvas", "global", "vogue", "prism", "sterling", "scholar", "impact"];
  // This test validates every layout and PDF export, so grant the test user the
  // full catalogue instead of depending on the default free-tier entitlement.
  await page.route("**/api/subscription/entitlement", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      tier: "premium", hasPlan: true, status: "active",
      allowedTemplateIds: templateIds, totalTemplates: 24,
      subscriptionId: "playwright-template-qa", cancelAtCycleEnd: false,
    }),
  }));
  await page.goto("/builder?template=atlas");
  await page.getByLabel("Full name").fill("Template Quality Check");
  await page.getByLabel("Professional title").fill("Cross-template PDF verification");
  await page.getByLabel("Professional summary").fill("A consistent resume preview should render across every available template.");

  for (const templateId of templateIds) {
    await page.getByLabel("Resume template").selectOption(templateId);
    const preview = page.locator(".resume-live");
    await expect(preview).toHaveClass(new RegExp("template-" + templateId));
    await expect(preview.locator(".live-header h1")).toHaveText("Template Quality Check");
    await expect(preview.locator(".live-header h2")).toHaveText("Cross-template PDF verification");
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    expect(pdf.subarray(0, 5).toString("ascii"), templateId + " PDF signature").toBe("%PDF-");
    expect(pdf.byteLength, templateId + " PDF size").toBeGreaterThan(5_000);
  }
});

test("login screen supports sign-in, account creation, and password reset modes", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveAttribute("type", "email");
  await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Build your next chapter." })).toBeVisible();
  await expect(page.getByRole("button", { name: /create your account/i })).toBeVisible();

  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password." })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByRole("button", { name: /send reset link/i })).toBeVisible();
  await page.getByRole("button", { name: /back to sign in/i }).click();
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});


test.describe("authentication request handling", () => {
  test("submits account creation and displays the email confirmation state", async ({ page }) => {
    let signupPayload: { email?: string; password?: string } | undefined;
    await page.route("**/auth/v1/signup*", async route => {
      signupPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "33333333-3333-4333-8333-333333333333",
          aud: "authenticated",
          role: "authenticated",
          email: "signup-e2e@example.invalid",
          confirmation_sent_at: new Date().toISOString(),
          app_metadata: { provider: "email", providers: ["email"] },
          user_metadata: {},
          identities: [],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
    });

    await page.goto("/login");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByLabel("Email address").fill("signup-e2e@example.invalid");
    await page.getByLabel("Password").fill("Strong-Test-Password-2026!");
    await page.getByRole("button", { name: /create your account/i }).click();

    await expect(page.getByRole("status")).toContainText("Check your inbox");
    expect(signupPayload?.email).toBe("signup-e2e@example.invalid");
    expect(signupPayload?.password).toBe("Strong-Test-Password-2026!");
  });

  test("requests password recovery and shows a privacy-safe confirmation", async ({ page }) => {
    let recoveryPayload: { email?: string } | undefined;
    await page.route("**/auth/v1/recover*", async route => {
      recoveryPayload = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    await page.goto("/login");
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await page.getByLabel("Email address").fill("recovery-e2e@example.invalid");
    await page.getByRole("button", { name: /send reset link/i }).click();

    await expect(page.getByRole("status")).toContainText("If an account exists");
    expect(recoveryPayload?.email).toBe("recovery-e2e@example.invalid");
  });

  test("shows a safe sign-in error when credentials are rejected", async ({ page }) => {
    await page.route("**/auth/v1/token**", async route => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ code: "invalid_credentials", message: "Invalid login credentials", msg: "Invalid login credentials" }),
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email address").fill("invalid-e2e@example.invalid");
    await page.getByLabel("Password").fill("Wrong-Password-2026!");
    await page.getByRole("button", { name: /sign in to workspace/i }).click();
    await expect(page.locator(".auth-error")).toContainText(/invalid login credentials/i);
    await expect(page).toHaveURL(/\/login$/);
  });
});

test("public pages expose a main landmark, a page heading, and named form controls", async ({ page }) => {
  for (const route of ["/", "/templates", "/builder", "/login"]) {
    await page.goto(route);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("h1").first()).toBeVisible();
    const unnamedControls = await page.locator("input, select, textarea, button").evaluateAll(elements =>
      elements.filter(element => {
        const el = element as HTMLElement;
        if (el instanceof HTMLInputElement && el.type === "hidden") return false;
        const name = el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent?.trim();
        const labelledBy = el.getAttribute("aria-labelledby");
        const associatedLabel = Boolean(el.closest("label"));
        return !name && !labelledBy && !associatedLabel;
      }).length
    );
    expect(unnamedControls, route + " has unnamed interactive controls").toBe(0);
  }
});

test("long resumes export to a multi-page A4 PDF without losing the document", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes("firefox") || testInfo.project.name.includes("webkit"), "PDF generation is Chromium-only in Playwright");
  await page.goto("/builder");
  await page.getByLabel("Full name").fill("Multi-page Resume Verification");
  await page.getByLabel("Professional title").fill("Senior Systems Engineer");
  await page.getByLabel("Professional summary").fill("A long resume used to verify page breaks and multi-page PDF output.");
  for (let index = 0; index < 12; index += 1) {
    await page.getByRole("button", { name: /add another position/i }).click();
    await page.getByPlaceholder(/job title · company/i).nth(index + 1).fill(
      `Role ${index + 1} · Example Company\n2020 — 2024\nDelivered platform improvements, collaborated across teams, documented operational processes, and improved reliability for production services.`
    );
  }
  const pdf = await page.pdf({ format: "A4", printBackground: true });
  const pdfText = pdf.toString("latin1");
  expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  expect((pdfText.match(/\/Type\s*\/Page\b/g) || []).length).toBeGreaterThan(1);
  expect(pdf.byteLength).toBeGreaterThan(10_000);
});


test("print mode removes editing controls and keeps the A4 resume canvas", async ({ page }) => {
  await page.goto("/builder");
  await page.getByLabel("Full name").fill("Print Preview Check");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".builder-top")).toBeHidden();
  await expect(page.locator(".editor-panel")).toBeHidden();
  await expect(page.locator(".preview-toolbar")).toBeHidden();
  await expect(page.locator(".resume-live")).toBeVisible();
  const width = await page.locator(".resume-live").evaluate(element => Number.parseFloat(getComputedStyle(element).width));
  expect(width).toBeGreaterThan(793);
  expect(width).toBeLessThan(795);
});

test("A4 PDF export produces a valid, non-empty PDF document", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes("firefox") || testInfo.project.name.includes("webkit"), "PDF generation is Chromium-only in Playwright");
  await page.goto("/builder");
  await page.getByLabel("Full name").fill("FOGE PDF Export Verification");
  await page.getByLabel("Professional title").fill("Resume Export Test");
  await page.getByLabel("Professional summary").fill(
    "This automated check verifies that the live resume preview can be rendered as a real A4 PDF document."
  );

  await expect(page.locator(".resume-live .live-header h1")).toHaveText("FOGE PDF Export Verification");
  const pdf = await page.pdf({ format: "A4", printBackground: true });
  expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  expect(pdf.byteLength).toBeGreaterThan(5_000);
  expect(pdf.toString("latin1")).toMatch(/\/Type\s*\/Page\b/);
});


test.describe("ATS analysis scoring", () => {
  test("scores matching terms and standard resume sections deterministically", () => {
    const result = analyzeATS(
      "PROFESSIONAL SUMMARY\nNetwork administrator with Windows Server and Active Directory skills.\nPROFESSIONAL EXPERIENCE\nManaged 25 servers and resolved 90% of tickets.\nEDUCATION\nDiploma in networking.\nSKILLS\nWindows Server, Active Directory, networking.",
      "Network administrator required. Windows Server, Active Directory, networking, troubleshooting and cloud skills preferred."
    );
    expect(result.matched).toContain("networking");
    expect(result.sectionScore).toBe(100);
    expect(result.impactScore).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThan(0);
    expect(result.missing).toContain("troubleshooting");
  });

  test("handles empty input safely", () => {
    const result = analyzeATS("", "");
    expect(result.score).toBe(0);
    expect(result.wordCount).toBe(0);
    expect(result.matched).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.suggestions.length).toBeGreaterThan(0);
  });

  test("does not reward repeated job-description words as separate keywords", () => {
    const one = analyzeATS("SKILLS\nPython, SQL, Docker", "Python SQL Docker");
    const repeated = analyzeATS("SKILLS\nPython SQL Docker", "Python Python Python SQL SQL Docker Docker Docker");
    expect(repeated.keywordScore).toBe(one.keywordScore);
  });
});


test.describe("resume cloud sync data integrity", () => {

  test("keeps account-owned local drafts separate and treats legacy drafts as guest-only", () => {
    const drafts = [
      { id: "account-a", ownerId: "user-a" },
      { id: "account-b", ownerId: "user-b" },
      { id: "guest", ownerId: null },
      { id: "legacy" },
    ];
    expect(getVisibleLocalResumes(drafts, "user-a").map(item => item.id)).toEqual(["account-a"]);
    expect(getVisibleLocalResumes(drafts, "user-b").map(item => item.id)).toEqual(["account-b"]);
    expect(getVisibleLocalResumes(drafts, null).map(item => item.id)).toEqual(["guest", "legacy"]);
  });

  test("does not expose a different account's draft when an ID is guessed", () => {
    const drafts = [{ id: "private-a", ownerId: "user-a", name: "Private resume" }];
    expect(getVisibleLocalResumes(drafts, "user-b").find(item => item.id === "private-a")).toBeUndefined();
  });

  test("updates and deletes a draft without dropping records owned by other accounts", () => {
    const initial = [
      { id: "user-a-draft", ownerId: "user-a", name: "A" },
      { id: "user-b-draft", ownerId: "user-b", name: "B" },
      { id: "guest-draft", ownerId: null, name: "Guest" },
    ];
    const updated = upsertLocalResume(initial, { id: "user-a-draft", ownerId: "user-a", name: "A updated" });
    expect(updated.map(item => item.id)).toEqual(["user-a-draft", "user-b-draft", "guest-draft"]);
    expect(updated[0].name).toBe("A updated");
    expect(removeLocalResume(updated, "user-a-draft").map(item => item.id)).toEqual(["user-b-draft", "guest-draft"]);
  });

  test("maps device drafts to account-owned rows with safe defaults", () => {
    const rows = toResumeUpsertRows([
      { id: "draft-1", name: "Untitled resume", role: "", updated: "Just now", template: "atlas" },
    ], "user-123");

    expect(rows).toEqual([{
      id: "draft-1",
      user_id: "user-123",
      name: "Untitled resume",
      target_role: "",
      template: "atlas",
      data: {},
      section_order: ["summary", "experience", "education", "skills"],
      hidden_sections: [],
    }]);
  });

  test("prefers cloud records and retains device-only drafts without duplicates", () => {
    const cloud = [{ id: "same-id", name: "Cloud version" }, { id: "cloud-only", name: "Cloud only" }];
    const local = [{ id: "same-id", name: "Stale device version" }, { id: "device-only", name: "Device only" }];

    expect(mergeCloudAndLocalResumes(cloud, local)).toEqual([
      { id: "same-id", name: "Cloud version" },
      { id: "cloud-only", name: "Cloud only" },
      { id: "device-only", name: "Device only" },
    ]);
  });

  test("preserves resume content and section preferences during cloud mapping", () => {
    const data = { name: "Ada Lovelace", skills: "TypeScript, SQL" };
    const rows = toResumeUpsertRows([{
      id: "draft-2", name: "Ada · Resume", role: "Engineer", updated: "Today",
      template: "vertex", data, sectionOrder: ["skills", "experience"],
      hiddenSections: ["education"],
    }], "user-456");

    expect(rows[0].data).toEqual(data);
    expect(rows[0].section_order).toEqual(["skills", "experience"]);
    expect(rows[0].hidden_sections).toEqual(["education"]);
    expect(rows[0].user_id).toBe("user-456");
  });
});


test.describe("AI gateway response handling", () => {
  test("extracts standard text completion responses", () => {
    expect(extractAIOutput({ choices: [{ message: { content: "  A stronger summary.  " } }] }))
      .toBe("A stronger summary.");
  });

  test("joins multipart text responses and ignores non-text parts", () => {
    expect(extractAIOutput({ choices: [{ message: { content: [
      { text: "First paragraph." }, { image: "ignored" }, { text: "Second paragraph." },
    ] } }] })).toBe("First paragraph.\nSecond paragraph.");
  });

  test("rejects malformed, missing and empty gateway payloads", () => {
    expect(extractAIOutput(null)).toBe("");
    expect(extractAIOutput({})).toBe("");
    expect(extractAIOutput({ choices: [] })).toBe("");
    expect(extractAIOutput({ choices: [{ message: { content: [{ image: "no text" }] } }] })).toBe("");
  });
});
