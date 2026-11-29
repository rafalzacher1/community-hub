import { utcIso } from "../membership/dates.server";
import type { EventRow } from "./types";

/** Event still has at least one "going" slot (or unlimited capacity). */
export function sqlGoingSlotAvailable(alias = "e"): string {
	return `(
    ${alias}.capacity IS NULL
    OR (
      SELECT COUNT(*) FROM event_registrations r
      WHERE r.event_id = ${alias}.id AND r.status = 'going'
    ) < ${alias}.capacity
  )`;
}

/** Event is at capacity and waitlist is enabled. */
export function sqlAtCapacityWaitlistEnabled(alias = "e"): string {
	return `(
    ${alias}.waitlist_enabled = 1
    AND ${alias}.capacity IS NOT NULL
    AND (
      SELECT COUNT(*) FROM event_registrations r
      WHERE r.event_id = ${alias}.id AND r.status = 'going'
    ) >= ${alias}.capacity
  )`;
}

export function sqlWaitlistPositionSubquery(eventIdPlaceholder = "?"): string {
	return `(
    SELECT COALESCE(MAX(waitlist_position), 0) + 1
    FROM event_registrations
    WHERE event_id = ${eventIdPlaceholder} AND status = 'waitlisted'
  )`;
}

export function sqlNoActiveMemberRegistration(
	eventIdCol: string,
	memberIdCol: string,
): string {
	return `NOT EXISTS (
    SELECT 1 FROM event_registrations r
    WHERE r.event_id = ${eventIdCol} AND r.member_id = ${memberIdCol}
    AND r.status IN ('going', 'waitlisted')
  )`;
}

type BatchStmt = D1PreparedStatement;

function totalBatchChanges(results: D1Result[]): number {
	return results.reduce((n, r) => n + Number(r.meta?.changes ?? 0), 0);
}

/** Promote FIFO head; runs inside db.batch (implicit transaction). */
export function buildPromoteWaitlistStatement(
	db: D1Database,
	event: EventRow,
	now: string,
): BatchStmt {
	return db
		.prepare(
			`UPDATE event_registrations
       SET status = 'going', waitlist_position = NULL, registered_at = ?, updated_at = ?
       WHERE id = (
         SELECT id FROM event_registrations
         WHERE event_id = ? AND status = 'waitlisted'
         ORDER BY waitlist_position ASC, id ASC
         LIMIT 1
       )
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlGoingSlotAvailable("e")}
       )`,
		)
		.bind(now, now, event.id, event.id);
}

export async function promotedRegistrationIdFromBatch(
	db: D1Database,
	eventId: number,
	promoteResult: D1Result,
	now: string,
): Promise<number | undefined> {
	if (Number(promoteResult.meta?.changes ?? 0) === 0) return undefined;
	const row = await db
		.prepare(
			`SELECT id FROM event_registrations
       WHERE event_id = ? AND status = 'going' AND updated_at = ?
       ORDER BY id DESC LIMIT 1`,
		)
		.bind(eventId, now)
		.first<{ id: number }>();
	return row?.id != null ? Number(row.id) : undefined;
}

export type MemberRegisterBatchOutcome =
	| { kind: "going" | "waitlisted" }
	| { kind: "full" }
	| { kind: "already" };

/** Member going/waitlist claim in one D1 batch (no explicit BEGIN). */
export async function memberRegisterBatch(
	db: D1Database,
	event: EventRow,
	memberId: number,
	ticketTypeId: number | null,
): Promise<MemberRegisterBatchOutcome> {
	const now = utcIso(new Date());
	const token = crypto.randomUUID();
	const eventId = event.id;

	const goingUpdate = db
		.prepare(
			`UPDATE event_registrations
       SET status = 'going', ticket_type_id = ?, waitlist_position = NULL,
           registered_at = ?, checkin_token = ?, updated_at = ?
       WHERE event_id = ? AND member_id = ? AND status = 'cancelled'
       AND ${sqlNoActiveMemberRegistration("event_id", "member_id")}
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlGoingSlotAvailable("e")}
       )`,
		)
		.bind(ticketTypeId, now, token, now, eventId, memberId, eventId);

	const goingInsert = db
		.prepare(
			`INSERT INTO event_registrations (
         event_id, member_id, ticket_type_id, status, waitlist_position, checkin_token,
         registered_at, created_at, updated_at
       )
       SELECT ?, ?, ?, 'going', NULL, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND member_id = ?
       )
       AND NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND member_id = ? AND status IN ('going', 'waitlisted')
       )
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlGoingSlotAvailable("e")}
       )`,
		)
		.bind(
			eventId,
			memberId,
			ticketTypeId,
			token,
			now,
			now,
			now,
			eventId,
			memberId,
			eventId,
			memberId,
			eventId,
		);

	const waitlistUpdate = db
		.prepare(
			`UPDATE event_registrations
       SET status = 'waitlisted', ticket_type_id = ?,
           waitlist_position = ${sqlWaitlistPositionSubquery("?")},
           registered_at = NULL, checkin_token = ?, updated_at = ?
       WHERE event_id = ? AND member_id = ? AND status = 'cancelled'
       AND ${sqlNoActiveMemberRegistration("event_id", "member_id")}
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlAtCapacityWaitlistEnabled("e")}
       )`,
		)
		.bind(ticketTypeId, eventId, token, now, eventId, memberId, eventId);

	const waitlistInsert = db
		.prepare(
			`INSERT INTO event_registrations (
         event_id, member_id, ticket_type_id, status, waitlist_position, checkin_token,
         registered_at, created_at, updated_at
       )
       SELECT ?, ?, ?, 'waitlisted', ${sqlWaitlistPositionSubquery("?")}, ?, NULL, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND member_id = ?
       )
       AND NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND member_id = ? AND status IN ('going', 'waitlisted')
       )
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlAtCapacityWaitlistEnabled("e")}
       )`,
		)
		.bind(
			eventId,
			memberId,
			ticketTypeId,
			eventId,
			token,
			now,
			now,
			eventId,
			memberId,
			eventId,
			memberId,
			eventId,
		);

	const results = await db.batch([
		goingUpdate,
		goingInsert,
		waitlistUpdate,
		waitlistInsert,
	]);

	const changes = totalBatchChanges(results);
	if (changes > 0) {
		const kind =
			(results[0].meta?.changes ?? 0) > 0 || (results[1].meta?.changes ?? 0) > 0
				? "going"
				: "waitlisted";
		return { kind };
	}

	const active = await db
		.prepare(
			`SELECT id FROM event_registrations
       WHERE event_id = ? AND member_id = ? AND status IN ('going', 'waitlisted')`,
		)
		.bind(eventId, memberId)
		.first();
	if (active) return { kind: "already" };
	return { kind: "full" };
}

export async function guestRegisterBatch(
	db: D1Database,
	event: EventRow,
	email: string,
	guestName: string | null,
	ticketTypeId: number | null,
): Promise<
	| { ok: true; kind: "going" | "waitlisted"; regId: number; token: string }
	| { ok: false; code: "full" }
> {
	const now = utcIso(new Date());
	const token = crypto.randomUUID();
	const eventId = event.id;

	const goingInsert = db
		.prepare(
			`INSERT INTO event_registrations (
         event_id, guest_email, guest_name, ticket_type_id, status, waitlist_position,
         checkin_token, registered_at, created_at, updated_at
       )
       SELECT ?, ?, ?, ?, 'going', NULL, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND lower(guest_email) = ? AND status != 'cancelled'
       )
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlGoingSlotAvailable("e")}
       )`,
		)
		.bind(
			eventId,
			email,
			guestName,
			ticketTypeId,
			token,
			now,
			now,
			now,
			eventId,
			email,
			eventId,
		);

	const waitlistInsert = db
		.prepare(
			`INSERT INTO event_registrations (
         event_id, guest_email, guest_name, ticket_type_id, status, waitlist_position,
         checkin_token, registered_at, created_at, updated_at
       )
       SELECT ?, ?, ?, ?, 'waitlisted', ${sqlWaitlistPositionSubquery("?")}, ?, NULL, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM event_registrations
         WHERE event_id = ? AND lower(guest_email) = ? AND status != 'cancelled'
       )
       AND EXISTS (
         SELECT 1 FROM events e WHERE e.id = ?
         AND ${sqlAtCapacityWaitlistEnabled("e")}
       )`,
		)
		.bind(
			eventId,
			email,
			guestName,
			ticketTypeId,
			eventId,
			token,
			now,
			now,
			eventId,
			email,
			eventId,
		);

	const results = await db.batch([goingInsert, waitlistInsert]);
	if (totalBatchChanges(results) === 0) {
		return { ok: false, code: "full" };
	}
	const kind = results[0].meta?.changes ? "going" : "waitlisted";
	const regId = Number(
		results[0].meta?.last_row_id || results[1].meta?.last_row_id || 0,
	);
	return { ok: true, kind, regId, token };
}