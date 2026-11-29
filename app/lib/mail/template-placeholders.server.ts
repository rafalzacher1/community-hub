/** Escape text for safe inclusion in HTML email (we use plain text in M5). */
export function escapePlainTextForEmail(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

export type RenewalTemplatePlaceholders = {
	member_name: string;
	membership_type: string;
	expiry_date: string;
	renew_link: string;
};

const PLACEHOLDER_KEYS = new Set([
	"member_name",
	"membership_type",
	"expiry_date",
	"renew_link",
]);

export function applySafeTemplatePlaceholders(
	template: string,
	values: RenewalTemplatePlaceholders,
): string {
	let out = template;
	for (const key of PLACEHOLDER_KEYS) {
		const raw = values[key as keyof RenewalTemplatePlaceholders] ?? "";
		const safe = escapePlainTextForEmail(raw);
		out = out.replaceAll(`{{${key}}}`, safe);
	}
	return out.replace(/\{\{[^}]+\}\}/g, "");
}

/** Replace {{key}} placeholders for event and guest mail templates. */
export function applyGenericTemplatePlaceholders(
	template: string,
	values: Record<string, string>,
): string {
	let out = template;
	for (const [key, raw] of Object.entries(values)) {
		const safe = escapePlainTextForEmail(raw);
		out = out.replaceAll(`{{${key}}}`, safe);
	}
	return out.replace(/\{\{[^}]+\}\}/g, "");
}