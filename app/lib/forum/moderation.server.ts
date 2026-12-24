import { utcIso } from "../membership/dates.server";
import type { ForumPostStatus } from "./types";
import { resolveReport } from "./reports.server";

export const FORUM_MODERATION_ACTIONS = [
	"hide_post",
	"remove_post",
	"lock_thread",
	"dismiss_report",
] as const;
export type ForumModerationAction = (typeof FORUM_MODERATION_ACTIONS)[number];

export type ForumModerationLogRow = {
	id: number;
	actorId: number;
	action: string;
	groupId: number | null;
	threadId: number | null;
	postId: number | null;
	reportId: number | null;
	reason: string | null;
	createdAt: string;
};

function mapLog(row: Record<string, unknown>): ForumModerationLogRow {
	return {
		id: Number(row.id),
		actorId: Number(row.actor_id),
		action: String(row.action),
		groupId: row.group_id != null ? Number(row.group_id) : null,
		threadId: row.thread_id != null ? Number(row.thread_id) : null,
		postId: row.post_id != null ? Number(row.post_id) : null,
		reportId: row.report_id != null ? Number(row.report_id) : null,
		reason: row.reason != null ? String(row.reason) : null,
		createdAt: String(row.created_at),
	};
}

export async function insertModerationLog(
	db: D1Database,
	input: {
		actorId: number;
		action: ForumModerationAction | string;
		groupId: number | null;
		threadId: number | null;
		postId: number | null;
		reportId: number | null;
		reason?: string | null;
	},
): Promise<number> {
	const now = utcIso(new Date());
	const res = await db
		.prepare(
			`INSERT INTO forum_moderation_log
       (actor_id, action, group_id, thread_id, post_id, report_id, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			input.actorId,
			input.action,
			input.groupId,
			input.threadId,
			input.postId,
			input.reportId,
			input.reason?.trim() || null,
			now,
		)
		.run();
	return Number(res.meta.last_row_id ?? 0);
}

export async function listModerationLog(
	db: D1Database,
	opts: { groupId: number | null | "all"; limit?: number },
): Promise<ForumModerationLogRow[]> {
	const limit = opts.limit ?? 100;
	let sql = `SELECT id, actor_id, action, group_id, thread_id, post_id, report_id, reason, created_at
    FROM forum_moderation_log`;
	const binds: unknown[] = [];
	if (opts.groupId !== "all") {
		if (opts.groupId == null) {
			sql += ` WHERE group_id IS NULL`;
		} else {
			sql += ` WHERE group_id = ?`;
			binds.push(opts.groupId);
		}
	}
	sql += ` ORDER BY created_at DESC LIMIT ?`;
	binds.push(limit);
	const { results } = await db
		.prepare(sql)
		.bind(...binds)
		.all<Record<string, unknown>>();
	return (results ?? []).map(mapLog);
}

export async function setPostStatus(
	db: D1Database,
	postId: number,
	status: ForumPostStatus,
): Promise<boolean> {
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`UPDATE forum_posts SET status = ?, updated_at = ?
         WHERE id = ? AND status IN ('visible', 'hidden')`,
			)
			.bind(status, now, postId),
	]);
	return (res?.meta?.changes ?? 0) > 0;
}

export async function applyModerationAction(
	db: D1Database,
	input: {
		actorId: number;
		action: ForumModerationAction;
		threadId: number;
		groupId: number | null;
		postId?: number;
		reportId?: number;
		reason?: string;
	},
): Promise<{ ok: true } | { ok: false; error: string }> {
	const { actorId, action, threadId, groupId } = input;
	const logReason = input.reason?.trim() || null;

	if (action === "lock_thread") {
		const now = utcIso(new Date());
		await db.batch([
			db
				.prepare(`UPDATE forum_threads SET locked = 1, updated_at = ? WHERE id = ?`)
				.bind(now, threadId),
		]);
		await insertModerationLog(db, {
			actorId,
			action,
			groupId,
			threadId,
			postId: input.postId ?? null,
			reportId: input.reportId ?? null,
			reason: logReason,
		});
		if (input.reportId != null) await resolveReport(db, input.reportId, actorId);
		return { ok: true };
	}

	if (action === "dismiss_report") {
		if (input.reportId == null) return { ok: false, error: "Report id required." };
		const resolved = await resolveReport(db, input.reportId, actorId);
		if (!resolved) return { ok: false, error: "Report not open." };
		await insertModerationLog(db, {
			actorId,
			action,
			groupId,
			threadId,
			postId: input.postId ?? null,
			reportId: input.reportId,
			reason: logReason,
		});
		return { ok: true };
	}

	if (input.postId == null) return { ok: false, error: "Post id required." };

	if (action === "hide_post") {
		const changed = await setPostStatus(db, input.postId, "hidden");
		if (!changed) return { ok: false, error: "Post cannot be hidden." };
	} else if (action === "remove_post") {
		const changed = await setPostStatus(db, input.postId, "removed");
		if (!changed) return { ok: false, error: "Post cannot be removed." };
	} else {
		return { ok: false, error: "Unknown action." };
	}

	await insertModerationLog(db, {
		actorId,
		action,
		groupId,
		threadId,
		postId: input.postId,
		reportId: input.reportId ?? null,
		reason: logReason,
	});
	if (input.reportId != null) await resolveReport(db, input.reportId, actorId);
	return { ok: true };
}