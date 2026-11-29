import { describe, expect, it } from "vitest";
import { applySafeTemplatePlaceholders } from "../app/lib/mail/template-placeholders.server";

describe("applySafeTemplatePlaceholders", () => {
	it("substitutes known placeholders and strips unknown", () => {
		const out = applySafeTemplatePlaceholders(
			"Hi {{member_name}} — {{evil}}",
			{
				member_name: "A&B",
				membership_type: "Monthly",
				expiry_date: "2026-01-01",
				renew_link: "https://example.test/renew",
			},
		);
		expect(out).toContain("A&amp;B");
		expect(out).not.toContain("{{evil}}");
		expect(out).not.toContain("<script");
	});
});