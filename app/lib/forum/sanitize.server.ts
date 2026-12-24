const ALLOWED_TAGS = new Set([
	"p",
	"br",
	"strong",
	"em",
	"code",
	"pre",
	"ul",
	"ol",
	"li",
	"blockquote",
	"a",
]);

const SAFE_URL = /^(https?:\/\/|\/)/i;

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

/** Strip dangerous URLs and attributes from a small HTML fragment. */
export function sanitizeForumHtml(raw: string): string {
	let html = raw.replace(
		/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
		"",
	);
	html = html.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "");
	html = html.replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "");
	html = html.replace(/\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
	html = html.replace(/\s+on\w+\s*=\s*[^\s>]*/gi, "");
	html = html.replace(/javascript:/gi, "blocked:");
	html = html.replace(/data:/gi, "blocked:");

	return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (tag) => {
		const match = /^<\/?([a-zA-Z][a-zA-Z0-9]*)/.exec(tag);
		const name = match?.[1]?.toLowerCase() ?? "";
		if (!ALLOWED_TAGS.has(name)) return "";
		if (name === "a") {
			const hrefMatch = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
			const href = hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? "";
			if (!href || !SAFE_URL.test(href.trim())) return "<a>";
			return `<a href="${escapeHtml(href.trim())}" rel="noopener noreferrer">`;
		}
		if (tag.startsWith("</")) return `</${name}>`;
		if (name === "br") return "<br />";
		return `<${name}>`;
	});
}

/** Minimal markdown → HTML then allowlist sanitizer (forum posts). */
export function renderForumMarkdown(md: string): string {
	const trimmed = md.trim().slice(0, 50_000);
	if (!trimmed) return "";

	const escaped = escapeHtml(trimmed);
	let html = escaped
		.replace(/^### (.+)$/gm, "<p><strong>$1</strong></p>")
		.replace(/^## (.+)$/gm, "<p><strong>$1</strong></p>")
		.replace(/^# (.+)$/gm, "<p><strong>$1</strong></p>")
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
		.replace(/\*([^*]+)\*/g, "<em>$1</em>")
		.replace(/`([^`]+)`/g, "<code>$1</code>")
		.replace(
			/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
			'<a href="$2">$1</a>',
		);

	html = html
		.split(/\n\n+/)
		.map((block) => {
			const t = block.trim();
			if (!t) return "";
			return `<p>${t.replace(/\n/g, "<br />")}</p>`;
		})
		.join("");

	return sanitizeForumHtml(html);
}

/** Strip tags for excerpts / plain storage checks. */
export function forumBodyToPlainText(md: string): string {
	return md
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 500);
}