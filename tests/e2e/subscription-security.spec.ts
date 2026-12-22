import { expect, test } from "@playwright/test";

test.describe("subscription security boundaries", () => {
  test("entitlement endpoint rejects anonymous requests", async ({ request }) => {
    const response = await request.get("/api/subscription/entitlement");
    expect(response.status()).toBe(401);
  });

  test("checkout rejects anonymous requests", async ({ request }) => {
    const response = await request.post("/api/subscription/checkout", { data: { tier: "pro" } });
    expect(response.status()).toBe(401);
  });

  test("checkout rejects unknown or free tiers when unauthenticated", async ({ request }) => {
    const response = await request.post("/api/subscription/checkout", { data: { tier: "enterprise" } });
    expect(response.status()).toBe(401);
  });

  test("webhook rejects missing signature", async ({ request }) => {
    const response = await request.post("/api/subscription/webhook", {
      data: { event: "subscription.activated" },
    });
    expect([400, 503]).toContain(response.status());
  });
});
