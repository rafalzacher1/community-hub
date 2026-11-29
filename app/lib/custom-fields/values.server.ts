import type { CustomFieldDefRow } from "./types";
import { validateCustomFieldValue } from "./validate.server";

export type FieldValueMap = Record<string, string>;

export async function loadMemberFieldValues(
	db: D1Database,
	memberId: number,
	defs: CustomFieldDefRow[],
): Promise<FieldValueMap> {
	if (defs.length === 0) return {};
	const res = await db
		.prepare(
			`SELECT d.key, v.value FROM custom_field_values v
       JOIN custom_field_defs d ON d.id = v.field_id
       WHERE v.entity_type = 'member' AND v.entity_id = ?
         AND d.archived_at IS NULL`,
		)
		.bind(memberId)
		.all<{ key: string; value: string | null }>();
	const allowed = new Set(defs.map((d) => d.key));
	const out: FieldValueMap = {};
	for (const row of res.results ?? []) {
		if (!allowed.has(row.key)) continue;
		out[row.key] = row.value != null ? String(row.value) : "";
	}
	for (const d of defs) {
		if (!(d.key in out)) out[d.key] = "";
	}
	return out;
}

export type SaveValuesResult =
	| { ok: true; values: FieldValueMap }
	| { ok: false; error: string };

export async function saveMemberFieldValues(
	db: D1Database,
	memberId: number,
	defs: CustomFieldDefRow[],
	incoming: Record<string, unknown>,
): Promise<SaveValuesResult> {
	const validated: FieldValueMap = {};
	for (const def of defs) {
		const raw =
			incoming[def.key] ??
			(def.type === "checkbox" ? incoming[def.key] ?? "0" : "");
		const check = validateCustomFieldValue(def, raw);
		if (!check.ok) return check;
		validated[def.key] = check.value;
	}

	for (const def of defs) {
		const value = validated[def.key] ?? "";
		const existing = await db
			.prepare(
				`SELECT id FROM custom_field_values
         WHERE field_id = ? AND entity_type = 'member' AND entity_id = ?`,
			)
			.bind(def.id, memberId)
			.first<{ id: number }>();
		if (value === "" && !def.required) {
			if (existing) {
				await db
					.prepare(`DELETE FROM custom_field_values WHERE id = ?`)
					.bind(existing.id)
					.run();
			}
			continue;
		}
		if (existing) {
			await db
				.prepare(`UPDATE custom_field_values SET value = ? WHERE id = ?`)
				.bind(value, existing.id)
				.run();
		} else {
			await db
				.prepare(
					`INSERT INTO custom_field_values (field_id, entity_type, entity_id, value)
           VALUES (?, 'member', ?, ?)`,
				)
				.bind(def.id, memberId, value)
				.run();
		}
	}
	return { ok: true, values: validated };
}