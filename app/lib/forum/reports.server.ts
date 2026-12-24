import { utcIso } from "../membership/dates.server";

export type ForumReportRow = {
	id: number;
	postId: number;
	reporterId: number;
	reason: string;
	status: string;
	resolvedBy: number | null;
	resolvedAt: string | null;
	createdAt: string;
};

function mapReport(row: Record<string, unknown>): ForumReportRow {
	return {
		id: Number(row.id),
		postId: Number(row.post_id),
		reporterId: Number(row.reporter_id),
		reason: String(row.reason),
		status: String(row.status),
		resolvedBy: row.resolved_by != null ? Number(row.resolved_by) : null,
		resolvedAt: row.resolved_at != null ? String(row.resolved_at) : null,
		createdAt: String(row.created_at),
	};
}

export async function createForumReport(
	db: D1Database,
	postId: number,
	reporterId: number,
	reason: string,
): Promise<{ ok: true; report: ForumReportRow } | { ok: false; error: string; code?: string }> {
	const trimmed = reason.trim();
	if (!trimmed) return { ok: false, error: "Reason is required." };
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`INSERT INTO forum_reports (post_id, reporter_id, reason, status, created_at)
         SELECT ?, ?, ?, 'open', ?
         WHERE NOT EXISTS (
           SELECT 1 FROM forum_reports
           WHERE post_id = ? AND reporter_id = ? AND status = 'open'
         )`,
			)
			.bind(postId, reporterId, trimmed, now, postId, reporterId),
	]);
	if ((res?.meta?.changes ?? 0) === 0) {
		return {
			ok: false,
			error: "You already have an open report on this post.",
			code: "duplicate",
		};
	}
	const row = await db
		.prepare(
			`SELECT id, post_id, reporter_id, reason, status, resolved_by, resolved_at, created_at
       FROM forum_reports WHERE id = ?`,
		)
		.bind(Number(res?.meta?.last_row_id ?? 0))
		.first<Record<string, unknown>>();
	if (!row) return { ok: false, error: "Failed to load report." };
	return { ok: true, report: mapReport(row) };
}

export async function getReportById(
	db: D1Database,
	reportId: number,
): Promise<ForumReportRow | null> {
	const row = await db
		.prepare(
			`SELECT id, post_id, reporter_id, reason, status, resolved_by, resolved_at, created_at
       FROM forum_reports WHERE id = ?`,
		)
		.bind(reportId)
		.first<Record<string, unknown>>();
	return row ? mapReport(row) : null;
}

export type ModerationQueueItem = ForumReportRow & {
	threadId: number;
	threadTitle: string;
	groupId: number | null;
	postAuthorId: number;
};

export async function listOpenReports(
	db: D1Database,
	opts: { groupId: number | null | "all"; limit?: number },
): Promise<ModerationQueueItem[]> {
	const limit = opts.limit ?? 100;
	let sql = `SELECT r.id, r.post_id, r.reporter_id, r.reason, r.status, r.resolved_by, r.resolved_at, r.created_at,
    t.id AS thread_id, t.title AS thread_title, t.group_id, p.author_id AS post_author_id
    FROM forum_reports r
    JOIN forum_posts p ON p.id = r.post_id
    JOIN forum_threads t ON t.id = p.thread_id
    WHERE r.status = 'open'`;
	const binds: unknown[] = [];
	if (opts.groupId !== "all") {
		if (opts.groupId == null) {
			sql += ` AND t.group_id IS NULL`;
		} else {
			sql += ` AND t.group_id = ?`;
			binds.push(opts.groupId);
		}
	}
	sql += ` ORDER BY r.created_at ASC LIMIT ?`;
	binds.push(limit);
	const { results } = await db
		.prepare(sql)
		.bind(...binds)
		.all<Record<string, unknown>>();
	return (results ?? []).map((row) => ({
		...mapReport(row),
		threadId: Number(row.thread_id),
		threadTitle: String(row.thread_title),
		groupId: row.group_id != null ? Number(row.group_id) : null,
		postAuthorId: Number(row.post_author_id),
	}));
}

export async function resolveReport(
	db: D1Database,
	reportId: number,
	resolverId: number,
): Promise<boolean> {
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`UPDATE forum_reports SET status = 'resolved', resolved_by = ?, resolved_at = ?
         WHERE id = ? AND status = 'open'`,
			)
			.bind(resolverId, now, reportId),
	]);
	return (res?.meta?.changes ?? 0) > 0;
}