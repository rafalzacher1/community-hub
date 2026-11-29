import { utcIso } from "../membership/dates.server";

export type CalendarTokenRow = {
	id: number;
	memberId: number;
	token: string;
	createdAt: string;
};

function newToken(): string {
	return crypto.randomUUID().replace(/-/g, "");
}

export async function getCalendarTokenForMember(
	db: D1Database,
	memberId: number,
): Promise<CalendarTokenRow> {
	const existing = await db
		.prepare(
			`SELECT id, member_id, token, created_at FROM calendar_tokens WHERE member_id = ? LIMIT 1`,
		)
		.bind(memberId)
		.first<Record<string, unknown>>();
	if (existing) {
		return {
			id: Number(existing.id),
			memberId: Number(existing.member_id),
			token: String(existing.token),
			createdAt: String(existing.created_at),
		};
	}
	const token = newToken();
	const now = utcIso(new Date());
	const res = await db
		.prepare(
			`INSERT INTO calendar_tokens (member_id, token, created_at) VALUES (?, ?, ?)`,
		)
		.bind(memberId, token, now)
		.run();
	return {
		id: Number(res.meta.last_row_id),
		memberId,
		token,
		createdAt: now,
	};
}

export async function getMemberIdByCalendarToken(
	db: D1Database,
	token: string,
): Promise<number | null> {
	const row = await db
		.prepare(`SELECT member_id FROM calendar_tokens WHERE token = ? LIMIT 1`)
		.bind(token)
		.first<{ member_id: number }>();
	return row?.member_id != null ? Number(row.member_id) : null;
}

/** Delete old token and insert a new one (invalidates prior feed URLs). */
export async function regenerateCalendarToken(
	db: D1Database,
	memberId: number,
): Promise<CalendarTokenRow> {
	const token = newToken();
	const now = utcIso(new Date());
	await db.batch([
		db.prepare(`DELETE FROM calendar_tokens WHERE member_id = ?`).bind(memberId),
		db
			.prepare(
				`INSERT INTO calendar_tokens (member_id, token, created_at) VALUES (?, ?, ?)`,
			)
			.bind(memberId, token, now),
	]);
	return { id: 0, memberId, token, createdAt: now };
}