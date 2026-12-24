export async function followThread(
	db: D1Database,
	threadId: number,
	memberId: number,
): Promise<void> {
	await db
		.prepare(
			`INSERT OR IGNORE INTO thread_follows (thread_id, member_id, notify) VALUES (?, ?, 1)`,
		)
		.bind(threadId, memberId)
		.run();
}

export async function unfollowThread(
	db: D1Database,
	threadId: number,
	memberId: number,
): Promise<void> {
	await db
		.prepare(`DELETE FROM thread_follows WHERE thread_id = ? AND member_id = ?`)
		.bind(threadId, memberId)
		.run();
}

export async function isFollowingThread(
	db: D1Database,
	threadId: number,
	memberId: number,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT 1 AS ok FROM thread_follows WHERE thread_id = ? AND member_id = ? AND notify = 1`,
		)
		.bind(threadId, memberId)
		.first<{ ok: number }>();
	return Boolean(row?.ok);
}