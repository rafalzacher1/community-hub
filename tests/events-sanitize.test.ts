import { describe, expect, it } from "vitest";
import { sanitizeEventDescription } from "../app/lib/events/sanitize.server";

describe("sanitizeEventDescription", () => {
	it("strips HTML tags", () => {
		const out = sanitizeEventDescription('<p>Hello</p><script>alert(1)</script>');
		expect(out).toBe("Hello");
		expect(out).not.toContain("<");
	});
});