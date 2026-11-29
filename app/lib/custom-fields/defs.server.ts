import type { CustomFieldAttachTarget, CustomFieldDefRow, CustomFieldScope } from "./types";
import {
	normalizeFieldType,
	normalizeFieldVisibility,
	parseOptionsJson,
	validateFieldDefInput,
	type DefInput,
	type ValidateDefResult,
} from "./validate.server";

export { validateFieldDefInput } from "./validate.server";

function rowToDef(r: Record<string, unknown>): CustomFieldDefRow {
	return {
		id: Number(r.id),
		scope: String(r.scope) as CustomFieldScope,
		key: String(r.key),
		label: String(r.label),
		type: normalizeFieldType(String(r.type)),
		options: parseOptionsJson(r.options_json != null ? String(r.options_json) : null),
		required: Boolean(r.required),
		visibility: normalizeFieldVisibility(String(r.visibility ?? "member")),
		membershipTypeId:
			r.membership_type_id != null ? Number(r.membership_type_id) : null,
		contextId: r.context_id != null ? Number(r.context_id) : null,
		sortOrder: Number(r.sort_order ?? 0),
		archivedAt: r.archived_at != null ? String(r.archived_at) : null,
	};
}

const SELECT_DEFS = `SELECT id, scope, key, label, type, options_json, required, visibility,
  membership_type_id, context_id, sort_order, archived_at
  FROM custom_field_defs`;

export async function listFieldDefsForAttach(
	db: D1Database,
	target: CustomFieldAttachTarget,
): Promise<CustomFieldDefRow[]> {
	const res = await db
		.prepare(
			`${SELECT_DEFS}
       WHERE scope = ? AND archived_at IS NULL
         AND (membership_type_id IS ? OR (membership_type_id IS NULL AND ? IS NULL))
         AND (context_id IS ? OR (context_id IS NULL AND ? IS NULL))
       ORDER BY sort_order, id`,
		)
		.bind(
			target.scope,
			target.membershipTypeId ?? null,
			target.membershipTypeId ?? null,
			target.contextId ?? null,
			target.contextId ?? null,
		)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map(rowToDef);
}

export async function listMemberProfileFieldDefs(
	db: D1Database,
): Promise<CustomFieldDefRow[]> {
	return listFieldDefsForAttach(db, { scope: "member" });
}

export async function getFieldDefById(
	db: D1Database,
	id: number,
): Promise<CustomFieldDefRow | null> {
	const row = await db
		.prepare(`${SELECT_DEFS} WHERE id = ?`)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? rowToDef(row) : null;
}

export type UpsertDefResult = { ok: true; id: number } | { ok: false; error: string };

export async function upsertMemberFieldDef(
	db: D1Database,
	input: DefInput,
	id?: number,
): Promise<UpsertDefResult> {
	const validated: ValidateDefResult = validateFieldDefInput({
		...input,
		scope: "member",
		membershipTypeId: null,
		contextId: null,
	});
	if (!validated.ok) return validated;
	const def = validated.def;
	const now = new Date().toISOString();
	const optionsJson =
		def.options && def.options.length > 0 ? JSON.stringify(def.options) : null;

	if (id != null) {
		const r = await db
			.prepare(
				`UPDATE custom_field_defs SET key = ?, label = ?, type = ?, options_json = ?,
         required = ?, visibility = ?, sort_order = ?, updated_at = ?
         WHERE id = ? AND scope = 'member' AND archived_at IS NULL`,
			)
			.bind(
				def.key,
				def.label,
				def.type,
				optionsJson,
				def.required ? 1 : 0,
				def.visibility,
				def.sortOrder ?? 0,
				now,
				id,
			)
			.run();
		if ((r.meta.changes ?? 0) === 0) {
			return { ok: false, error: "Field not found." };
		}
		return { ok: true, id };
	}

	const ins = await db
		.prepare(
			`INSERT INTO custom_field_defs
       (scope, key, label, type, options_json, required, visibility, membership_type_id, context_id, sort_order, created_at, updated_at)
       VALUES ('member', ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
		)
		.bind(
			def.key,
			def.label,
			def.type,
			optionsJson,
			def.required ? 1 : 0,
			def.visibility,
			def.sortOrder ?? 0,
			now,
			now,
		)
		.run();
	const newId =
		ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
	if (!newId) return { ok: false, error: "Failed to create field." };
	return { ok: true, id: newId };
}

export async function archiveMemberFieldDef(
	db: D1Database,
	id: number,
): Promise<boolean> {
	const now = new Date().toISOString();
	const r = await db
		.prepare(
			`UPDATE custom_field_defs SET archived_at = ?, updated_at = ?
       WHERE id = ? AND scope = 'member' AND archived_at IS NULL`,
		)
		.bind(now, now, id)
		.run();
	return (r.meta.changes ?? 0) > 0;
}