import { deleteOrAnonymiseMember } from "./delete-member.server";

export type DataRequestRow = {
	id: number;
	memberId: number;
	kind: "export" | "delete";
	status: string;
	requestedAt: string;
	completedAt: string | null;
	handledBy: number | null;
	memberEmail: string | null;
};

export async function createDataRequest(
	db: D1Database,
	memberId: number,
	kind: "export" | "delete",
): Promise<number> {
	const now = new Date().toISOString();
	const pending = await db
		.prepare(
			`SELECT id FROM data_requests WHERE member_id = ? AND kind = ? AND status = 'pending' LIMIT 1`,
		)
		.bind(memberId, kind)
		.first<{ id: number }>();
	if (pending) return Number(pending.id);
	const res = await db
		.prepare(
			`INSERT INTO data_requests (member_id, kind, status, requested_at, created_at, updated_at)
       VALUES (?, ?, 'pending', ?, ?, ?)`,
		)
		.bind(memberId, kind, now, now, now)
		.run();
	return Number(res.meta.last_row_id);
}

export async function listPendingDeleteRequests(db: D1Database): Promise<DataRequestRow[]> {
	const res = await db
		.prepare(
			`SELECT dr.*, m.email AS member_email FROM data_requests dr
       JOIN members m ON m.id = dr.member_id
       WHERE dr.kind = 'delete' AND dr.status = 'pending'
       ORDER BY dr.requested_at ASC`,
		)
		.all<{
			id: number;
			member_id: number;
			kind: string;
			status: string;
			requested_at: string;
			completed_at: string | null;
			handled_by: number | null;
			member_email: string;
		}>();
	return (res.results ?? []).map((r) => ({
		id: Number(r.id),
		memberId: Number(r.member_id),
		kind: r.kind as "delete",
		status: String(r.status),
		requestedAt: String(r.requested_at),
		completedAt: r.completed_at != null ? String(r.completed_at) : null,
		handledBy: r.handled_by != null ? Number(r.handled_by) : null,
		memberEmail: String(r.member_email),
	}));
}

export async function rejectDataRequest(
	db: D1Database,
	requestId: number,
	adminId: number,
): Promise<boolean> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`UPDATE data_requests SET status = 'rejected', handled_by = ?, completed_at = ?, updated_at = ?
       WHERE id = ? AND status = 'pending'`,
		)
		.bind(adminId, now, now, requestId)
		.run();
	return (res.meta.changes ?? 0) > 0;
}

export async function approveDeleteRequest(
	db: D1Database,
	requestId: number,
	adminId: number,
	opts?: { r2?: R2Bucket | null },
): Promise<{ ok: true } | { ok: false; error: string }> {
	const row = await db
		.prepare(`SELECT member_id, kind, status FROM data_requests WHERE id = ?`)
		.bind(requestId)
		.first<{ member_id: number; kind: string; status: string }>();
	if (!row || row.kind !== "delete" || row.status !== "pending") {
		return { ok: false, error: "Request not found" };
	}
	const deleted = await deleteOrAnonymiseMember(db, Number(row.member_id), { r2: opts?.r2 });
	if (!deleted.ok) {
		return { ok: false, error: deleted.error ?? deleted.code };
	}
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE data_requests SET status = 'completed', handled_by = ?, completed_at = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(adminId, now, now, requestId)
		.run();
	return { ok: true };
}