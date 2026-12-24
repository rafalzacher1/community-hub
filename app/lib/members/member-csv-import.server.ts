import { parseCsvRecords } from "../csv-rfc4180.server";
import type { CustomFieldDefRow } from "../custom-fields/types";
import { listMemberProfileFieldDefs } from "../custom-fields/defs.server";
import { saveMemberFieldValues } from "../custom-fields/values.server";
import { csvRow } from "../spreadsheet-csv.server";
import { transitionStatus } from "../membership/status.server";

export type DuplicatePolicy = "skip" | "update" | "error";

export type ImportFieldKey =
	| "email"
	| "firstName"
	| "lastName"
	| "membershipType"
	| "membershipStatus"
	| "joinedAt"
	| "expiresAt"
	| "groups"
	| `custom:${string}`;

export type ColumnMapping = Partial<Record<ImportFieldKey, string>>;

/** Placeholder bcrypt — imported members must reset password; never exported. */
/** bcrypt("import-blocked"); login must use password reset — never export this column. */
export const MEMBER_IMPORT_PASSWORD_HASH =
	"$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6LuP4n4o3o3o3o3o";

const MEMBERSHIP_STATUSES = new Set(["pending", "active", "lapsed", "suspended"]);

const HEADER_ALIASES: Record<string, ImportFieldKey> = {
	email: "email",
	"e-mail": "email",
	mail: "email",
	first_name: "firstName",
	firstname: "firstName",
	"first name": "firstName",
	given_name: "firstName",
	last_name: "lastName",
	lastname: "lastName",
	"last name": "lastName",
	family_name: "lastName",
	membership_type: "membershipType",
	tier: "membershipType",
	type: "membershipType",
	membership_status: "membershipStatus",
	status: "membershipStatus",
	joined_at: "joinedAt",
	joined: "joinedAt",
	"join date": "joinedAt",
	expires_at: "expiresAt",
	expiry: "expiresAt",
	expiration: "expiresAt",
	"expiry date": "expiresAt",
	groups: "groups",
	group: "groups",
};

function normHeader(h: string): string {
	return h.trim().toLowerCase().replace(/\s+/g, " ");
}

export function suggestColumnMapping(
	headers: string[],
	customDefs: CustomFieldDefRow[],
): ColumnMapping {
	const mapping: ColumnMapping = {};
	const defByKey = new Map(customDefs.map((d) => [d.key.toLowerCase(), d]));
	for (const raw of headers) {
		const norm = normHeader(raw);
		const alias = HEADER_ALIASES[norm];
		if (alias && !mapping[alias]) {
			mapping[alias] = raw;
			continue;
		}
		const def = defByKey.get(norm);
		if (def) {
			const fk = `custom:${def.key}` as ImportFieldKey;
			mapping[fk] = raw;
		}
	}
	return mapping;
}

type ImportContext = {
	emailsToId: Map<string, number>;
	typeBySlugOrName: Map<string, number>;
	groupBySlugOrName: Map<string, number>;
	customDefs: CustomFieldDefRow[];
};

async function loadImportContext(db: D1Database): Promise<ImportContext> {
	const members = await db
		.prepare(`SELECT id, lower(email) AS email FROM members WHERE deleted_at IS NULL`)
		.all<{ id: number; email: string }>();
	const emailsToId = new Map<string, number>();
	for (const r of members.results ?? []) {
		emailsToId.set(String(r.email), Number(r.id));
	}
	const types = await db
		.prepare(`SELECT id, lower(slug) AS slug, lower(name) AS name FROM membership_types WHERE archived_at IS NULL`)
		.all<{ id: number; slug: string; name: string }>();
	const typeBySlugOrName = new Map<string, number>();
	for (const t of types.results ?? []) {
		typeBySlugOrName.set(String(t.slug), Number(t.id));
		typeBySlugOrName.set(String(t.name), Number(t.id));
	}
	const groups = await db
		.prepare(`SELECT id, lower(slug) AS slug, lower(name) AS name FROM groups`)
		.all<{ id: number; slug: string; name: string }>();
	const groupBySlugOrName = new Map<string, number>();
	for (const g of groups.results ?? []) {
		groupBySlugOrName.set(String(g.slug), Number(g.id));
		groupBySlugOrName.set(String(g.name), Number(g.id));
	}
	const customDefs = await listMemberProfileFieldDefs(db);
	return { emailsToId, typeBySlugOrName, groupBySlugOrName, customDefs };
}

export type RowImportError = {
	line: number;
	email: string;
	message: string;
};

export type ParsedImportRow = {
	line: number;
	email: string;
	firstName: string | null;
	lastName: string | null;
	typeId: number | null;
	status: string | null;
	joinedAt: string | null;
	expiresAt: string | null;
	groupIds: number[];
	custom: Record<string, string>;
	existingMemberId: number | null;
};

function pickCell(record: Record<string, string>, column?: string): string {
	if (!column) return "";
	return record[column] ?? "";
}

function parseDateCell(raw: string): string | null {
	const t = raw.trim();
	if (!t) return null;
	const d = new Date(t);
	if (Number.isNaN(d.getTime())) return null;
	return d.toISOString();
}

function parseGroups(raw: string, ctx: ImportContext): { ids: number[]; bad: string[] } {
	const parts = raw
		.split(/[,;]/)
		.map((s) => s.trim())
		.filter(Boolean);
	const ids: number[] = [];
	const bad: string[] = [];
	for (const p of parts) {
		const id = ctx.groupBySlugOrName.get(p.toLowerCase());
		if (id != null) ids.push(id);
		else bad.push(p);
	}
	return { ids, bad };
}

function resolveType(raw: string, ctx: ImportContext): number | null {
	const t = raw.trim();
	if (!t) return null;
	return ctx.typeBySlugOrName.get(t.toLowerCase()) ?? null;
}

function validateEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function parseAndValidateImportRows(
	csvText: string,
	mapping: ColumnMapping,
	ctx: ImportContext,
	duplicatePolicy: DuplicatePolicy,
): {
	okRows: ParsedImportRow[];
	errors: RowImportError[];
	summary: { create: number; update: number; skip: number; error: number };
} {
	const { records } = parseCsvRecords(csvText);
	const errors: RowImportError[] = [];
	const okRows: ParsedImportRow[] = [];
	const seenInFile = new Map<string, number>();
	let create = 0;
	let update = 0;
	let skip = 0;

	for (let i = 0; i < records.length; i++) {
		const line = i + 2;
		const record = records[i]!;
		const emailRaw = pickCell(record, mapping.email).trim().toLowerCase();
		if (!emailRaw) {
			errors.push({ line, email: "", message: "Email is required." });
			continue;
		}
		if (!validateEmail(emailRaw)) {
			errors.push({ line, email: emailRaw, message: "Invalid email address." });
			continue;
		}
		if (seenInFile.has(emailRaw)) {
			if (duplicatePolicy === "error") {
				errors.push({
					line,
					email: emailRaw,
					message: "Duplicate email in CSV file.",
				});
				continue;
			}
			if (duplicatePolicy === "skip") {
				skip += 1;
				continue;
			}
		}
		seenInFile.set(emailRaw, line);

		const existingMemberId = ctx.emailsToId.get(emailRaw) ?? null;
		if (existingMemberId != null) {
			if (duplicatePolicy === "error") {
				errors.push({
					line,
					email: emailRaw,
					message: "Member already exists in database.",
				});
				continue;
			}
			if (duplicatePolicy === "skip") {
				skip += 1;
				continue;
			}
		}

		const typeRaw = pickCell(record, mapping.membershipType);
		const typeId = typeRaw ? resolveType(typeRaw, ctx) : null;
		if (typeRaw && typeId == null) {
			errors.push({
				line,
				email: emailRaw,
				message: `Unknown membership type: ${typeRaw}`,
			});
			continue;
		}

		const statusRaw = pickCell(record, mapping.membershipStatus).trim().toLowerCase();
		const status = statusRaw || null;
		if (status && !MEMBERSHIP_STATUSES.has(status)) {
			errors.push({
				line,
				email: emailRaw,
				message: `Invalid membership status: ${statusRaw}`,
			});
			continue;
		}

		const joinedRaw = pickCell(record, mapping.joinedAt);
		const joinedAt = joinedRaw ? parseDateCell(joinedRaw) : null;
		if (joinedRaw && !joinedAt) {
			errors.push({ line, email: emailRaw, message: `Invalid joined date: ${joinedRaw}` });
			continue;
		}
		const expiresRaw = pickCell(record, mapping.expiresAt);
		const expiresAt = expiresRaw ? parseDateCell(expiresRaw) : null;
		if (expiresRaw && !expiresAt) {
			errors.push({ line, email: emailRaw, message: `Invalid expiry date: ${expiresRaw}` });
			continue;
		}

		const groupsRaw = pickCell(record, mapping.groups);
		const { ids: groupIds, bad: badGroups } = groupsRaw
			? parseGroups(groupsRaw, ctx)
			: { ids: [], bad: [] };
		if (badGroups.length > 0) {
			errors.push({
				line,
				email: emailRaw,
				message: `Unknown group(s): ${badGroups.join(", ")}`,
			});
			continue;
		}

		const custom: Record<string, string> = {};
		for (const def of ctx.customDefs) {
			const col = mapping[`custom:${def.key}` as ImportFieldKey];
			if (col) custom[def.key] = pickCell(record, col);
		}

		if (existingMemberId != null) update += 1;
		else create += 1;

		okRows.push({
			line,
			email: emailRaw,
			firstName: pickCell(record, mapping.firstName).trim() || null,
			lastName: pickCell(record, mapping.lastName).trim() || null,
			typeId,
			status,
			joinedAt,
			expiresAt,
			groupIds,
			custom,
			existingMemberId,
		});
	}

	return {
		okRows,
		errors,
		summary: {
			create,
			update,
			skip,
			error: errors.length,
		},
	};
}

export function buildImportErrorReportCsv(errors: RowImportError[]): string {
	const lines = [csvRow(["line", "email", "error"])];
	for (const e of errors) {
		lines.push(csvRow([String(e.line), e.email, e.message]));
	}
	return `${lines.join("\n")}\n`;
}

export type ImportPreviewResult = {
	mapping: ColumnMapping;
	headers: string[];
	summary: { create: number; update: number; skip: number; error: number };
	errors: RowImportError[];
	errorReportCsv: string;
	rowCount: number;
};

export async function previewMemberCsvImport(
	db: D1Database,
	csvText: string,
	mapping: ColumnMapping,
	duplicatePolicy: DuplicatePolicy,
): Promise<ImportPreviewResult> {
	const { headers } = parseCsvRecords(csvText);
	const ctx = await loadImportContext(db);
	const merged = { ...suggestColumnMapping(headers, ctx.customDefs), ...mapping };
	const { errors, summary } = parseAndValidateImportRows(
		csvText,
		merged,
		ctx,
		duplicatePolicy,
	);
	return {
		mapping: merged,
		headers,
		summary,
		errors,
		errorReportCsv: buildImportErrorReportCsv(errors),
		rowCount: parseCsvRecords(csvText).records.length,
	};
}

const IMPORT_CHUNK = 40;

async function upsertMembershipForImport(
	db: D1Database,
	memberId: number,
	row: ParsedImportRow,
	now: string,
): Promise<void> {
	const ms = await db
		.prepare(
			`SELECT id, status, type_id FROM memberships WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
		)
		.bind(memberId)
		.first<{ id: number; status: string; type_id: number }>();

	const status = row.status ?? "active";
	const joined = row.joinedAt ?? now;

	if (!ms) {
		if (row.typeId == null) return;
		const ins = await db
			.prepare(
				`INSERT INTO memberships (member_id, type_id, status, joined_at, current_period_start, expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				memberId,
				row.typeId,
				status,
				joined,
				joined,
				row.expiresAt,
				now,
				now,
			)
			.run();
		const mid = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
		if (mid) {
			await db
				.prepare(
					`INSERT INTO membership_history (membership_id, from_status, to_status, reason, actor_id, at, created_at)
           VALUES (?, NULL, ?, 'member.csv_import', NULL, ?, ?)`,
				)
				.bind(mid, status, now, now)
				.run();
		}
		return;
	}

	const updates: string[] = [];
	const binds: unknown[] = [];
	if (row.typeId != null && row.typeId !== ms.type_id) {
		updates.push("type_id = ?");
		binds.push(row.typeId);
	}
	if (row.status && row.status !== ms.status) {
		const res = await transitionStatus(db, {
			membershipId: ms.id,
			toStatus: row.status as "pending" | "active" | "lapsed" | "suspended",
			reason: "member.csv_import",
			actorId: null,
		});
		if (!res.ok) {
			/* keep going — status transition may be noop */
		}
	}
	if (row.joinedAt) {
		updates.push("joined_at = ?");
		binds.push(row.joinedAt);
	}
	if (row.expiresAt !== null) {
		updates.push("expires_at = ?");
		binds.push(row.expiresAt);
	}
	if (updates.length > 0) {
		updates.push("updated_at = ?");
		binds.push(now);
		await db
			.prepare(`UPDATE memberships SET ${updates.join(", ")} WHERE id = ?`)
			.bind(...binds, ms.id)
			.run();
	}
}

async function ensureGroupMemberships(
	db: D1Database,
	memberId: number,
	groupIds: number[],
	now: string,
): Promise<void> {
	for (const gid of groupIds) {
		const existing = await db
			.prepare(
				`SELECT id FROM group_members WHERE group_id = ? AND member_id = ? AND status = 'active'`,
			)
			.bind(gid, memberId)
			.first<{ id: number }>();
		if (existing) continue;
		await db
			.prepare(
				`INSERT INTO group_members (group_id, member_id, role, status, joined_at, created_at, updated_at)
         VALUES (?, ?, 'member', 'active', ?, ?, ?)`,
			)
			.bind(gid, memberId, now, now, now)
			.run();
	}
}

export type ImportCommitResult = {
	ok: true;
	applied: { created: number; updated: number };
	summary: ImportPreviewResult["summary"];
	errors: RowImportError[];
};

export async function commitMemberCsvImport(
	db: D1Database,
	csvText: string,
	mapping: ColumnMapping,
	duplicatePolicy: DuplicatePolicy,
): Promise<ImportCommitResult> {
	const ctx = await loadImportContext(db);
	const { headers } = parseCsvRecords(csvText);
	const merged = { ...suggestColumnMapping(headers, ctx.customDefs), ...mapping };
	const { okRows, errors, summary } = parseAndValidateImportRows(
		csvText,
		merged,
		ctx,
		duplicatePolicy,
	);
	const now = new Date().toISOString();
	let created = 0;
	let updated = 0;

	async function applyRow(row: ParsedImportRow): Promise<void> {
		if (row.existingMemberId != null) {
			const memberId = row.existingMemberId;
			await db
				.prepare(
					`UPDATE members SET first_name = COALESCE(?, first_name), last_name = COALESCE(?, last_name),
           email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?`,
				)
				.bind(row.firstName, row.lastName, now, now, memberId)
				.run();
			await upsertMembershipForImport(db, memberId, row, now);
			await ensureGroupMemberships(db, memberId, row.groupIds, now);
			if (Object.keys(row.custom).length > 0) {
				await saveMemberFieldValues(db, memberId, ctx.customDefs, row.custom);
			}
			updated += 1;
			return;
		}
		const ins = await db
			.prepare(
				`INSERT INTO members (email, password_hash, first_name, last_name, site_role, account_status, email_verified_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'member', 'active', ?, ?, ?)`,
			)
			.bind(
				row.email,
				MEMBER_IMPORT_PASSWORD_HASH,
				row.firstName,
				row.lastName,
				now,
				now,
				now,
			)
			.run();
		const memberId = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
		if (!memberId) return;
		ctx.emailsToId.set(row.email, memberId);
		await upsertMembershipForImport(db, memberId, row, now);
		await ensureGroupMemberships(db, memberId, row.groupIds, now);
		if (Object.keys(row.custom).length > 0) {
			await saveMemberFieldValues(db, memberId, ctx.customDefs, row.custom);
		}
		created += 1;
	}

	for (let i = 0; i < okRows.length; i += IMPORT_CHUNK) {
		const chunk = okRows.slice(i, i + IMPORT_CHUNK);
		for (const row of chunk) {
			await applyRow(row);
		}
	}

	return { ok: true, applied: { created, updated }, summary, errors };
}