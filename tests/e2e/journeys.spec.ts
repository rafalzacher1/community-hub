import { test, expect } from "@playwright/test";

test.describe("v1 journey HTTP smoke", () => {
	test("registration API validates input (membership type or password)", async ({ request }) => {
		const res = await request.post("/api/register", {
			data: {
				email: `journey-${Date.now()}@example.test`,
				password: "short",
				firstName: "J",
				lastName: "Test",
			},
			headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5173" },
		});
		expect(res.status()).toBeGreaterThanOrEqual(400);
		const text = await res.text();
		expect(text.toLowerCase()).toMatch(/password|membership/);
	});

	test("event browse API responds for anonymous users", async ({ request }) => {
		const res = await request.get("/api/events-browse.data", {
			headers: { Accept: "application/json" },
		});
		expect(res.status()).toBe(200);
	});

	test("GDPR export blocked without session", async ({ request }) => {
		const res = await request.get("/api/gdpr/export", { maxRedirects: 0 });
		expect([302, 303, 401]).toContain(res.status());
	});

	test("forum moderation queue requires auth", async ({ request }) => {
		const res = await request.get("/api/forum/moderation.data", {
			headers: { Accept: "application/json" },
		});
		expect(res.status()).toBe(401);
	});

	test("campaigns list requires auth", async ({ request }) => {
		const res = await request.get("/api/campaigns.data", {
			headers: { Accept: "application/json" },
		});
		expect(res.status()).toBe(401);
	});
});