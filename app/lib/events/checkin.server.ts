import { utcIso } from "../membership/dates.server";
import type { EventRegistrationRow, EventRow, RegistrationStatus } from "./types";

export type AttendeeListRow = EventRegistrationRow & {
	displayName: string | null;
	email: string | null;
	checkedInAt: string | null;
	checkedInBy: number | null;
	checkinToken: string | null;
};

function mapAttendee(row: Record<string, unknown>): AttendeeListRow {
	return {
		id: Number(row.id),
		eventId: Number(row.event_id),
		memberId: row.member_id != null ? Number(row.member_id) : null,
		guestName: row.guest_name != null ? String(row.guest_name) : null,
		guestEmail: row.guest_email != null ? String(row.guest_email) : null,
		ticketTypeId: row.ticket_type_id != null ? Number(row.ticket_type_id) : null,
		status: String(row.status) as RegistrationStatus,
		waitlistPosition:
			row.waitlist_position != null ? Number(row.waitlist_position) : null,
		registeredAt: row.registered_at != null ? String(row.registered_at) : null,
		displayName:
			row.display_name != null
				? String(row.display_name)
				: row.guest_name != null
					? String(row.guest_name)
					: null,
		email:
			row.email != null
				? String(row.email)
				: row.guest_email != null
					? String(row.guest_email)
					: null,
		checkedInAt: row.checked_in_at != null ? String(row.checked_in_at) : null,
		checkedInBy: row.checked_in_by != null ? Number(row.checked_in_by) : null,
		checkinToken: row.checkin_token != null ? String(row.checkin_token) : null,
	};
}

const attendeeSelect = `SELECT r.id, r.event_id, r.member_id, r.guest_name, r.guest_email,
  r.ticket_type_id, r.status, r.waitlist_position, r.registered_at,
  r.checked_in_at, r.checked_in_by, r.checkin_token,
  m.display_name, m.email
FROM event_registrations r
LEFT JOIN members m ON m.id = r.member_id`;

export async function listEventAttendees(
	db: D1Database,
	eventId: number,
	search?: string,
): Promise<AttendeeListRow[]> {
	const q = (search ?? "").trim().toLowerCase();
	let sql = `${attendeeSelect}
WHERE r.event_id = ? AND r.status != 'cancelled'`;
	const binds: unknown[] = [eventId];
	if (q) {
		sql += ` AND (
      LOWER(COALESCE(m.display_name, '')) LIKE ?
      OR LOWER(COALESCE(m.email, '')) LIKE ?
      OR LOWER(COALESCE(r.guest_name, '')) LIKE ?
      OR LOWER(COALESCE(r.guest_email, '')) LIKE ?
    )`;
		const like = `%${q}%`;
		binds.push(like, like, like, like);
	}
	sql += ` ORDER BY
    CASE r.status
      WHEN 'checked_in' THEN 0
      WHEN 'going' THEN 1
      WHEN 'waitlisted' THEN 2
      WHEN 'no_show' THEN 3
      ELSE 4
    END,
    r.waitlist_position,
    r.id`;
	const { results } = await db
		.prepare(sql)
		.bind(...binds)
		.all<Record<string, unknown>>();
	return (results ?? []).map(mapAttendee);
}

export type CheckInResult =
	| { ok: true; registrationId: number }
	| { ok: false; error: string; code?: "already" | "invalid" };

export async function checkInRegistration(
	db: D1Database,
	eventId: number,
	registrationId: number,
	checkedInBy: number,
): Promise<CheckInResult> {
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`UPDATE event_registrations
         SET status = 'checked_in', checked_in_at = ?, checked_in_by = ?, updated_at = ?
         WHERE id = ? AND event_id = ? AND status = 'going'`,
			)
			.bind(now, checkedInBy, now, registrationId, eventId),
	]);
	if ((res?.meta?.changes ?? 0) === 0) {
		const row = await db
			.prepare(`SELECT status FROM event_registrations WHERE id = ? AND event_id = ?`)
			.bind(registrationId, eventId)
			.first<{ status: string }>();
		if (row?.status === "checked_in") {
			return { ok: false, error: "Already checked in.", code: "already" };
		}
		return { ok: false, error: "Registration not eligible for check-in.", code: "invalid" };
	}
	return { ok: true, registrationId };
}

export async function checkInByToken(
	db: D1Database,
	eventId: number,
	token: string,
	checkedInBy: number,
): Promise<CheckInResult> {
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`UPDATE event_registrations
         SET status = 'checked_in', checked_in_at = ?, checked_in_by = ?, updated_at = ?
         WHERE checkin_token = ? AND event_id = ? AND status = 'going'`,
			)
			.bind(now, checkedInBy, now, token, eventId),
	]);
	if ((res?.meta?.changes ?? 0) === 0) {
		const row = await db
			.prepare(
				`SELECT status FROM event_registrations WHERE checkin_token = ? AND event_id = ?`,
			)
			.bind(token, eventId)
			.first<{ status: string }>();
		if (row?.status === "checked_in") {
			return { ok: false, error: "Already checked in.", code: "already" };
		}
		return { ok: false, error: "Invalid or ineligible check-in token.", code: "invalid" };
	}
	const idRow = await db
		.prepare(`SELECT id FROM event_registrations WHERE checkin_token = ? AND event_id = ?`)
		.bind(token, eventId)
		.first<{ id: number }>();
	return { ok: true, registrationId: Number(idRow?.id ?? 0) };
}

export function eventHasEnded(event: EventRow, now = new Date()): boolean {
	const end = event.endsAt ? new Date(event.endsAt) : new Date(event.startsAt);
	return now.getTime() > end.getTime();
}

export async function markRegistrationNoShow(
	db: D1Database,
	event: EventRow,
	registrationId: number,
): Promise<CheckInResult> {
	if (!eventHasEnded(event)) {
		return { ok: false, error: "Event has not ended yet.", code: "invalid" };
	}
	const now = utcIso(new Date());
	const [res] = await db.batch([
		db
			.prepare(
				`UPDATE event_registrations
         SET status = 'no_show', updated_at = ?
         WHERE id = ? AND event_id = ? AND status = 'going'`,
			)
			.bind(now, registrationId, event.id),
	]);
	if ((res?.meta?.changes ?? 0) === 0) {
		return { ok: false, error: "Registration not eligible for no-show.", code: "invalid" };
	}
	return { ok: true, registrationId };
}

export async function markAllGoingNoShowsAfterEvent(
	db: D1Database,
	event: EventRow,
): Promise<number> {
	if (!eventHasEnded(event)) return 0;
	const now = utcIso(new Date());
	const res = await db
		.prepare(
			`UPDATE event_registrations
       SET status = 'no_show', updated_at = ?
       WHERE event_id = ? AND status = 'going'`,
		)
		.bind(now, event.id)
		.run();
	return Number(res.meta.changes ?? 0);
}