import { describe, expect, it } from "vitest";
import { renderForumMarkdown, sanitizeForumHtml } from "../app/lib/forum/sanitize.server";

describe("forum markdown sanitization", () => {
	it("strips script tags and on* handlers", () => {
		const html = sanitizeForumHtml(
			'<p onclick="alert(1)">Hi<script>alert(1)</script></p>',
		);
		expect(html).not.toMatch(/script/i);
		expect(html).not.toMatch(/onclick/i);
		expect(html).toContain("Hi");
	});

	it("blocks javascript: and data: URLs in links", () => {
		const html = renderForumMarkdown("[x](javascript:alert(1)) [y](data:text/html,exploit)");
		expect(html).not.toMatch(/javascript:/i);
		expect(html).not.toMatch(/data:/i);
	});

	it("removes svg and iframe", () => {
		const html = sanitizeForumHtml('<svg onload="x"></svg><iframe src="x"></iframe><p>ok</p>');
		expect(html).not.toMatch(/svg|iframe/i);
		expect(html).toContain("ok");
	});

	it("allows safe https links from markdown", () => {
		const html = renderForumMarkdown("See [site](https://example.test/path)");
		expect(html).toContain('href="https://example.test/path"');
	});
});