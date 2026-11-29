/** Plain-text event descriptions only (strip HTML for safe display). */
export function sanitizeEventDescription(raw: string): string {
	const noScript = raw.replace(
		/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
		"",
	);
	const text = noScript.replace(/<[^>]+>/g, "");
	return text.trim().slice(0, 50_000);
}