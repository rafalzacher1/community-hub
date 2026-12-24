import { utcIso } from "../membership/dates.server";
import type { ForumPostRow, ForumThreadRow } from "./types";

function mapThread(row: Record<string, unknown>): ForumThreadRow {
	return {
		id: Number(row.id),
		groupId: row.group_id != null ? Number(row.group_id) : null,
		title: String(row.title),
		authorId: Number(row.author_id),
		pinned: Boolean(Number(row.pinned ?? 0)),
		locked: Boolean(Number(row.locked ?? 0)),
		status: String(row.status),
		lastPostAt: row.last_post_at != null ? String(row.last_post_at) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

function mapPost(row: Record<string, unknown>): ForumPostRow {
	return {
		id: Number(row.id),
		threadId: Number(row.thread_id),
		authorId: Number(row.author_id),
		bodyMd: String(row.body_md),
		status: String(row.status) as ForumPostRow["status"],
		editedAt: row.edited_at != null ? String(row.edited_at) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

export async function listThreads(
	db: D1Database,
	opts: { groupId: number | null; limit?: number },
): Promise<ForumThreadRow[]> {
	const limit = opts.limit ?? 50;
	const sql =
		opts.groupId == null
			? `SELECT id, group_id, title, author_id, pinned, locked, status, last_post_at, created_at, updated_at
         FROM forum_threads WHERE group_id IS NULL ORDER BY pinned DESC, last_post_at DESC, id DESC LIMIT ?`
			: `SELECT id, group_id, title, author_id, pinned, locked, status, last_post_at, created_at, updated_at
         FROM forum_threads WHERE group_id = ? ORDER BY pinned DESC, last_post_at DESC, id DESC LIMIT ?`;
	const stmt = db.prepare(sql);
	const bound = opts.groupId == null ? stmt.bind(limit) : stmt.bind(opts.groupId, limit);
	const { results } = await bound.all<Record<string, unknown>>();
	return (results ?? []).map(mapThread);
}

export async function getThreadById(
	db: D1Database,
	threadId: number,
): Promise<ForumThreadRow | null> {
	const row = await db
		.prepare(
			`SELECT id, group_id, title, author_id, pinned, locked, status, last_post_at, created_at, updated_at
       FROM forum_threads WHERE id = ?`,
		)
		.bind(threadId)
		.first<Record<string, unknown>>();
	return row ? mapThread(row) : null;
}

export async function listPostsForThread(
	db: D1Database,
	threadId: number,
	includeHidden: boolean,
): Promise<ForumPostRow[]> {
	const statusClause = includeHidden
		? `status IN ('visible', 'hidden')`
		: `status = 'visible'`;
	const { results } = await db
		.prepare(
			`SELECT id, thread_id, author_id, body_md, status, edited_at, created_at, updated_at
       FROM forum_posts WHERE thread_id = ? AND ${statusClause} ORDER BY created_at ASC`,
		)
		.bind(threadId)
		.all<Record<string, unknown>>();
	return (results ?? []).map(mapPost);
}

export async function createThreadWithPost(
	db: D1Database,
	input: {
		groupId: number | null;
		title: string;
		authorId: number;
		bodyMd: string;
	},
): Promise<{ ok: true; thread: ForumThreadRow; post: ForumPostRow } | { ok: false; error: string }> {
	const title = input.title.trim();
	if (!title) return { ok: false, error: "Title required." };
	if (!input.bodyMd.trim()) return { ok: false, error: "Message required." };
	const now = utcIso(new Date());

	const results = await db.batch([
		db
			.prepare(
				`INSERT INTO forum_threads (group_id, title, author_id, last_post_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
			)
			.bind(input.groupId, title, input.authorId, now, now, now),
	]);

	const threadId = Number(results[0]?.meta?.last_row_id ?? 0);
	if (!threadId) return { ok: false, error: "Failed to create thread." };

	const postResults = await db.batch([
		db
			.prepare(
				`INSERT INTO forum_posts (thread_id, author_id, body_md, status, created_at, updated_at)
         VALUES (?, ?, ?, 'visible', ?, ?)`,
			)
			.bind(threadId, input.authorId, input.bodyMd.trim(), now, now),
	]);
	const postId = Number(postResults[0]?.meta?.last_row_id ?? 0);
	const thread = await getThreadById(db, threadId);
	const postRow = await db
		.prepare(
			`SELECT id, thread_id, author_id, body_md, status, edited_at, created_at, updated_at FROM forum_posts WHERE id = ?`,
		)
		.bind(postId)
		.first<Record<string, unknown>>();
	if (!thread || !postRow) return { ok: false, error: "Failed to load thread." };
	return { ok: true, thread, post: mapPost(postRow) };
}

export async function addReply(
	db: D1Database,
	thread: ForumThreadRow,
	authorId: number,
	bodyMd: string,
): Promise<{ ok: true; post: ForumPostRow } | { ok: false; error: string; code?: string }> {
	if (thread.locked) return { ok: false, error: "Thread is locked.", code: "locked" };
	const now = utcIso(new Date());
	const results = await db.batch([
		db
			.prepare(
				`INSERT INTO forum_posts (thread_id, author_id, body_md, status, created_at, updated_at)
         SELECT ?, ?, ?, 'visible', ?, ?
         WHERE (SELECT locked FROM forum_threads WHERE id = ?) = 0`,
			)
			.bind(thread.id, authorId, bodyMd.trim(), now, now, thread.id),
		db
			.prepare(`UPDATE forum_threads SET last_post_at = ?, updated_at = ? WHERE id = ?`)
			.bind(now, now, thread.id),
	]);
	if ((results[0]?.meta?.changes ?? 0) === 0) {
		return { ok: false, error: "Could not post reply.", code: "locked" };
	}
	const postId = Number(results[0]?.meta?.last_row_id ?? 0);
	const row = await db
		.prepare(
			`SELECT id, thread_id, author_id, body_md, status, edited_at, created_at, updated_at FROM forum_posts WHERE id = ?`,
		)
		.bind(postId)
		.first<Record<string, unknown>>();
	if (!row) return { ok: false, error: "Failed to load post." };
	return { ok: true, post: mapPost(row) };
}

export async function setThreadPinned(
	db: D1Database,
	threadId: number,
	pinned: boolean,
): Promise<void> {
	const now = utcIso(new Date());
	await db
		.prepare(`UPDATE forum_threads SET pinned = ?, updated_at = ? WHERE id = ?`)
		.bind(pinned ? 1 : 0, now, threadId)
		.run();
}

export async function setThreadLocked(
	db: D1Database,
	threadId: number,
	locked: boolean,
): Promise<void> {
	const now = utcIso(new Date());
	await db
		.prepare(`UPDATE forum_threads SET locked = ?, updated_at = ? WHERE id = ?`)
		.bind(locked ? 1 : 0, now, threadId)
		.run();
}

export async function updateOwnPost(
	db: D1Database,
	postId: number,
	authorId: number,
	bodyMd: string,
): Promise<{ ok: true; post: ForumPostRow } | { ok: false; error: string }> {
	const now = utcIso(new Date());
	const res = await db
		.prepare(
			`UPDATE forum_posts SET body_md = ?, edited_at = ?, updated_at = ?
       WHERE id = ? AND author_id = ? AND status = 'visible'`,
		)
		.bind(bodyMd.trim(), now, now, postId, authorId)
		.run();
	if ((res.meta?.changes ?? 0) === 0) return { ok: false, error: "Post not found." };
	const row = await db
		.prepare(
			`SELECT id, thread_id, author_id, body_md, status, edited_at, created_at, updated_at FROM forum_posts WHERE id = ?`,
		)
		.bind(postId)
		.first<Record<string, unknown>>();
	return row ? { ok: true, post: mapPost(row) } : { ok: false, error: "Load failed." };
}