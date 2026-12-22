import { expect, test } from "@playwright/test";

test.describe("Authentication entry points", () => {
  test("login page exposes sign-in, account creation, and password recovery", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Build your next chapter." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create your account" })).toBeVisible();

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Forgot password?", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Reset your password." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
  });

  test("authentication entry responses are not cacheable", async ({ page }) => {
    const response = await page.goto("/login");
    expect(response).not.toBeNull();
    expect(response!.headers()["cache-control"]).toBe("private, no-store");
  });

  for (const route of ["/dashboard", "/jobs", "/interview", "/career", "/cover-letters", "/ats", "/ai-writer", "/reset-password"]) {
    test(`guest access to ${route} is redirected to sign-in`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    });
  }

  test("guest users can open the resume builder and create a local draft", async ({ page }) => {
    await page.goto("/builder");
    await expect(page.getByRole("heading", { name: "Tell your story." })).toBeVisible();
    await page.getByLabel("Full name").fill("Guest Draft Check");
    await expect(page.locator(".resume-live .live-header h1")).toHaveText("Guest Draft Check");
  });

  test("a malformed session token never grants workspace access", async ({ page, context, baseURL }) => {
    const host = new URL(baseURL!).hostname;
    await context.addCookies([{
      name: "sb-wpxuyhuykqkxwxmsyzrb-auth-token",
      value: "not-a-valid-session",
      domain: host,
      path: "/",
      httpOnly: false,
      secure: host !== "127.0.0.1",
      sameSite: "Lax",
    }]);
    await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("an expired access token with an unusable refresh token is rejected", async ({ page, context, baseURL }) => {
    const host = new URL(baseURL!).hostname;
    const expiredJwt = [
      Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url"),
      Buffer.from(JSON.stringify({ sub: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", exp: 1, iat: 0 })).toString("base64url"),
      "",
    ].join(".");
    const session = {
      access_token: expiredJwt,
      refresh_token: "expired-refresh-token",
      token_type: "bearer",
      expires_in: 0,
      expires_at: 1,
      user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated" },
    };
    await context.addCookies([{
      name: "sb-wpxuyhuykqkxwxmsyzrb-auth-token",
      value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"),
      domain: host,
      path: "/",
      httpOnly: false,
      secure: host !== "127.0.0.1",
      sameSite: "Lax",
    }]);
    await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("missing authentication callback code returns a safe error", async ({ page }) => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/login\?error=auth_callback_failed/);
    await expect(page.locator(".auth-error")).toContainText("could not be verified");
  });

  test("authentication callback does not accept an external redirect destination", async ({ page }) => {
    await page.goto("/auth/callback?next=https%3A%2F%2Fexample.org%2Fsteal-session");
    await expect(page).toHaveURL(/\/login\?error=auth_callback_failed/);
    await expect(page).not.toHaveURL(/example\.org/);
  });
});
