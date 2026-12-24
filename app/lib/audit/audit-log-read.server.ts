import { csvRow } from "../spreadsheet-csv.server";

export type AuditLogQuery = {
	actorId?: number;
	action?: string;
	entityType?: string;
	entityId?: number;
	from?: string;
	to?: string;
	page?: number;
	pageSize?: number;
};

export type AuditLogRow = {
	id: number;
	at: string;
	actorId: number | null;
	actorEmail: string | null;
	action: string;
	entityType: string;
	entityId: number | null;
};

export type AuditLogListResult = {
	items: AuditLogRow[];
	total: number;
	page: number;
	pageSize: number;
};

const MAX_PAGE = 200;

function clampPage(q: AuditLogQuery) {
	const page = Math.max(1, Number(q.page ?? 1));
	const pageSize = Math.min(MAX_PAGE, Math.max(1, Number(q.pageSize ?? 50)));
	return { page, pageSize, offset: (page - 1) * pageSize };
}

function buildWhere(q: AuditLogQuery): { sql: string; binds: unknown[] } {
	const where: string[] = [];
	const binds: unknown[] = [];
	if (q.actorId != null && Number.isInteger(q.actorId)) {
		where.push(`a.actor_id = ?`);
		binds.push(q.actorId);
	}
	if (q.action?.trim()) {
		where.push(`a.action = ?`);
		binds.push(q.action.trim());
	}
	if (q.entityType?.trim()) {
		where.push(`a.entity_type = ?`);
		binds.push(q.entityType.trim());
	}
	if (q.entityId != null && Number.isInteger(q.entityId)) {
		where.push(`a.entity_id = ?`);
		binds.push(q.entityId);
	}
	if (q.from?.trim()) {
		where.push(`a.at >= ?`);
		binds.push(q.from.trim());
	}
	if (q.to?.trim()) {
		where.push(`a.at <= ?`);
		binds.push(q.to.trim());
	}
	const sql = where.length ? where.join(" AND ") : "1=1";
	return { sql, binds };
}

export async function listAuditLogEntries(
	db: D1Database,
	query: AuditLogQuery,
): Promise<AuditLogListResult> {
	const { page, pageSize, offset } = clampPage(query);
	const { sql, binds } = buildWhere(query);
	const countRow = await db
		.prepare(`SELECT COUNT(*) AS c FROM audit_log a WHERE ${sql}`)
		.bind(...binds)
		.first<{ c: number }>();
	const total = Number(countRow?.c ?? 0);
	const res = await db
		.prepare(
			`SELECT a.id, a.at, a.actor_id, a.action, a.entity_type, a.entity_id, m.email AS actor_email
       FROM audit_log a
       LEFT JOIN members m ON m.id = a.actor_id
       WHERE ${sql}
       ORDER BY a.at DESC, a.id DESC
       LIMIT ? OFFSET ?`,
		)
		.bind(...binds, pageSize, offset)
		.all<{
			id: number;
			at: string;
			actor_id: number | null;
			action: string;
			entity_type: string;
			entity_id: number | null;
			actor_email: string | null;
		}>();
	const items = (res.results ?? []).map((r) => ({
		id: Number(r.id),
		at: String(r.at),
		actorId: r.actor_id != null ? Number(r.actor_id) : null,
		actorEmail: r.actor_email != null ? String(r.actor_email) : null,
		action: String(r.action),
		entityType: String(r.entity_type),
		entityId: r.entity_id != null ? Number(r.entity_id) : null,
	}));
	return { items, total, page, pageSize };
}

export async function exportAuditLogCsv(
	db: D1Database,
	query: AuditLogQuery,
	limit = 5000,
): Promise<string> {
	const { sql, binds } = buildWhere(query);
	const res = await db
		.prepare(
			`SELECT a.id, a.at, a.actor_id, a.action, a.entity_type, a.entity_id, m.email AS actor_email
       FROM audit_log a
       LEFT JOIN members m ON m.id = a.actor_id
       WHERE ${sql}
       ORDER BY a.at DESC, a.id DESC
       LIMIT ?`,
		)
		.bind(...binds, limit)
		.all<{
			id: number;
			at: string;
			actor_id: number | null;
			action: string;
			entity_type: string;
			entity_id: number | null;
			actor_email: string | null;
		}>();
	const lines = [
		csvRow(["id", "at", "actor_id", "actor_email", "action", "entity_type", "entity_id"]),
	];
	for (const r of res.results ?? []) {
		lines.push(
			csvRow([
				String(r.id),
				String(r.at),
				r.actor_id != null ? String(r.actor_id) : "",
				r.actor_email != null ? String(r.actor_email) : "",
				String(r.action),
				String(r.entity_type),
				r.entity_id != null ? String(r.entity_id) : "",
			]),
		);
	}
	return lines.join("\n") + "\n";
}