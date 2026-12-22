import { expect, test } from "@playwright/test";

test("reminder delivery cron rejects requests without its secret", async ({ request }) => {
  const response = await request.get("/api/cron/reminders");
  expect(response.status()).toBe(401);
  await expect(response.json()).resolves.toMatchObject({ error: "Unauthorized." });
});

test("auth callback without a one-time code returns safely to sign in", async ({ page }) => {
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/login\?error=auth_callback_failed$/);
  await expect(page.locator(".auth-error")).toContainText(/could not be verified/i);
});

test("login controls expose a visible keyboard focus indicator", async ({ page }) => {
  await page.goto("/login");
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement)) return null;
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor };
  });
  expect(focus).not.toBeNull();
  expect(focus?.outlineStyle).not.toBe("none");
  expect(Number.parseFloat(focus?.outlineWidth || "0")).toBeGreaterThanOrEqual(2);
});

test("notification preference and push endpoints require an authenticated session", async ({ request }) => {
  const responses = await Promise.all([
    request.get("/api/notifications/preferences"),
    request.patch("/api/notifications/preferences", {
      data: { email_enabled: true, push_enabled: false, timezone: "Asia/Kolkata" },
    }),
    request.post("/api/notifications/push", {
      data: { endpoint: "https://fcm.googleapis.com/example", keys: { p256dh: "key", auth: "secret" } },
    }),
    request.delete("/api/notifications/push", { data: { endpoint: "https://fcm.googleapis.com/example" } }),
  ]);
  for (const response of responses) expect(response.status()).toBe(401);
});


test("ATS resume extraction requires an authenticated session", async ({ request }) => {
  const response = await request.post("/api/ats/extract");
  expect(response.status()).toBe(401);
  await expect(response.json()).resolves.toMatchObject({
    error: "Sign in before uploading a resume.",
  });
});
