import { test, expect } from "@playwright/test";

test.describe("public pages smoke", () => {
  test("home page loads", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /frequently asked questions/i })).toBeVisible();
  });

  test("login page loads", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("register page loads", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /join the community/i })).toBeVisible();
  });

  test("anonymous API users endpoint returns 401 JSON", async ({ request }) => {
    const res = await request.get("/api/users.data", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
    const text = await res.text();
    expect(text).not.toMatch(/\$2[ab]\$/);
  });

  test("unknown personal calendar feed returns 404", async ({ request }) => {
    const res = await request.get("/api/calendar/not-a-real-token/ics");
    expect(res.status()).toBe(404);
  });

  test("site forum API is hidden when disabled", async ({ request }) => {
    const res = await request.get("/api/forum.data", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(404);
  });

  test("public announcements API responds", async ({ request }) => {
    const res = await request.get("/api/announcements.data?scope=public", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("items");
  });

  test("email unsubscribe page without token shows error state", async ({ page }) => {
    await page.goto("/email/unsubscribe");
    await expect(page.getByRole("heading", { name: /unsubscribe/i })).toBeVisible();
    await expect(page.getByText(/invalid or has expired/i)).toBeVisible();
  });

  test("stripe webhook rejects missing signature", async ({ request }) => {
    const res = await request.post("/api/webhooks/stripe", {
      data: "{}",
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("forum moderation API requires auth", async ({ request }) => {
    const res = await request.get("/api/forum/moderation.data", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("campaigns API requires auth", async ({ request }) => {
    const res = await request.get("/api/campaigns.data", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("member CSV export requires auth", async ({ request }) => {
    const res = await request.get("/dashboard/members/export", { maxRedirects: 0 });
    expect([302, 303, 307, 401]).toContain(res.status());
  });

  test("member CSV import page requires auth", async ({ request }) => {
    const res = await request.get("/dashboard/members/import", { maxRedirects: 0 });
    expect([302, 303, 307, 401]).toContain(res.status());
  });

  test("admin members API requires auth", async ({ request }) => {
    const res = await request.get("/api/admin/members.data", {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("GDPR data export requires auth", async ({ request }) => {
    const res = await request.get("/api/gdpr/export", { maxRedirects: 0 });
    expect([302, 303, 307, 401]).toContain(res.status());
  });

  test("unknown CMS page returns 404", async ({ page }) => {
    const res = await page.goto("/p/not-a-real-slug-m10");
    expect(res?.status()).toBe(404);
  });
});