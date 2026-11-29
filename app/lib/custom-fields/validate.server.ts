import {
	CUSTOM_FIELD_TYPES,
	type CustomFieldDefRow,
	type CustomFieldScope,
	type CustomFieldType,
	type CustomFieldVisibility,
} from "./types";

const KEY_RE = /^[a-z][a-z0-9_]{0,63}$/;

export function parseOptionsJson(raw: string | null): string[] {
	if (!raw || String(raw).trim() === "") return [];
	try {
		const parsed = JSON.parse(String(raw)) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((x) => (typeof x === "string" ? x.trim() : ""))
			.filter(Boolean)
			.slice(0, 100);
	} catch {
		return [];
	}
}

export function normalizeFieldVisibility(raw: string): import("./types").CustomFieldVisibility {
	const v = raw.trim().toLowerCase();
	if (v === "admin") return "admin";
	if (v === "member") return "member";
	if (v === "directory" || v === "public") return "directory";
	return "member";
}

export function normalizeFieldType(raw: string): CustomFieldType {
	const t = raw.trim().toLowerCase();
	if (t === "textarea" || t === "long_text") return "long_text";
	if ((CUSTOM_FIELD_TYPES as readonly string[]).includes(t)) {
		return t as CustomFieldType;
	}
	return "text";
}

export type DefInput = {
	scope: CustomFieldScope;
	key: string;
	label: string;
	type: CustomFieldType;
	options?: string[];
	required?: boolean;
	visibility?: CustomFieldVisibility;
	membershipTypeId?: number | null;
	contextId?: number | null;
	sortOrder?: number;
};

export type ValidateDefResult =
	| { ok: true; def: DefInput }
	| { ok: false; error: string };

export function validateFieldDefInput(input: DefInput): ValidateDefResult {
	const key = input.key.trim();
	const label = input.label.trim();
	if (!KEY_RE.test(key)) {
		return { ok: false, error: "Key must be snake_case (a-z, digits, underscore)." };
	}
	if (!label) return { ok: false, error: "Label is required." };
	if (!CUSTOM_FIELD_TYPES.includes(input.type)) {
		return { ok: false, error: "Unsupported field type." };
	}
	const options = (input.options ?? []).map((o) => o.trim()).filter(Boolean);
	if (
		(input.type === "single_select" || input.type === "multi_select") &&
		options.length < 1
	) {
		return { ok: false, error: "Select fields need at least one option." };
	}
	const visibility = input.visibility ?? "member";
	if (!["admin", "member", "directory"].includes(visibility)) {
		return { ok: false, error: "Invalid visibility." };
	}
	return {
		ok: true,
		def: {
			...input,
			key,
			label,
			options,
			visibility,
		},
	};
}

function basicUrlOk(s: string): boolean {
	const withProto =
		s.startsWith("http://") || s.startsWith("https://") ? s : `https://${s}`;
	try {
		const u = new URL(withProto);
		return Boolean(u.hostname);
	} catch {
		return false;
	}
}

export type ValidateValueResult = { ok: true; value: string } | { ok: false; error: string };

export function validateCustomFieldValue(
	def: Pick<CustomFieldDefRow, "type" | "label" | "required" | "options">,
	raw: unknown,
): ValidateValueResult {
	const str =
		raw == null
			? ""
			: def.type === "multi_select" && Array.isArray(raw)
				? JSON.stringify(raw.map((x) => String(x).trim()).filter(Boolean))
				: String(raw).trim();

	if (def.required && str === "") {
		return { ok: false, error: `${def.label} is required.` };
	}
	if (str === "") return { ok: true, value: "" };

	switch (def.type) {
		case "text":
		case "long_text":
			if (str.length > 8000) {
				return { ok: false, error: `${def.label} is too long.` };
			}
			return { ok: true, value: str };
		case "number": {
			if (!/^-?\d+(\.\d+)?$/.test(str)) {
				return { ok: false, error: `${def.label} must be a number.` };
			}
			return { ok: true, value: str };
		}
		case "date":
			if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
				return { ok: false, error: `${def.label} must be YYYY-MM-DD.` };
			}
			return { ok: true, value: str };
		case "url":
			if (!basicUrlOk(str)) {
				return { ok: false, error: `${def.label} must be a valid URL.` };
			}
			return { ok: true, value: str };
		case "checkbox":
			return { ok: true, value: str === "1" || str === "true" ? "1" : "0" };
		case "single_select":
			if (!def.options.includes(str)) {
				return { ok: false, error: `${def.label}: invalid option.` };
			}
			return { ok: true, value: str };
		case "multi_select": {
			let values: string[] = [];
			try {
				const parsed = JSON.parse(str) as unknown;
				if (Array.isArray(parsed)) {
					values = parsed.map((x) => String(x).trim()).filter(Boolean);
				}
			} catch {
				values = str.split(",").map((s) => s.trim()).filter(Boolean);
			}
			for (const v of values) {
				if (!def.options.includes(v)) {
					return { ok: false, error: `${def.label}: invalid option "${v}".` };
				}
			}
			return { ok: true, value: JSON.stringify(values) };
		}
		default:
			return { ok: true, value: str };
	}
}