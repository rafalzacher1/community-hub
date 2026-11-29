import { utcIso } from "../membership/dates.server";
import { can, type PermissionUser } from "../permissions";
import {
	buildEventResource,
	canViewEvent,
	type EventViewerContext,
	memberMeetsEventTiers,
} from "./access.server";
import type { EventRegistrationRow, EventRow, RegistrationStatus } from "./types";
import { getTicketTypeById, ticketTypeEligible } from "./tickets.server";
import {
	buildPromoteWaitlistStatement,
	guestRegisterBatch,
	memberRegisterBatch,
	promotedRegistrationIdFromBatch,
	sqlWaitlistPositionSubquery,
} from "./rsvp-capacity.server";

export type RsvpResult =
	| { ok: true; registration: EventRegistrationRow; promoted?: boolean }
	| { ok: false; error: string; code?: string };

function mapReg(row: Record<string, unknown>): EventRegistrationRow {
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
	};
}

export function registrationWindowOpen(event: EventRow, now = new Date()): boolean {
	const t = now.toISOString();
	if (event.registrationOpensAt && t < event.registrationOpensAt) return false;
	if (event.registrationClosesAt && t > event.registrationClosesAt) return false;
	return true;
}

export function canMemberRsvp(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (event.status !== "published" || event.archivedAt) return false;
	if (!registrationWindowOpen(event)) return false;
	if (!canViewEvent(user, event, ctx)) return false;
	if (event.visibility === "tiers" && !memberMeetsEventTiers(event, ctx)) {
		return false;
	}
	if (event.visibility === "group" && event.groupId != null) {
		if (!ctx.memberGroupIds.includes(String(event.groupId))) return false;
	}
	if (!user) return event.visibility === "public";
	return can(user, "event_rsvp", buildEventResource(event, ctx));
}

export function canGuestRsvp(event: EventRow): boolean {
	return (
		event.visibility === "public" &&
		event.allowGuests &&
		event.status === "published" &&
		!event.archivedAt &&
		registrationWindowOpen(event)
	);
}

export async function countRegistrationsByStatus(
	db: D1Database,
	eventId: number,
	status: RegistrationStatus,
): Promise<number> {
	const row = await db
		.prepare(
			`SELECT COUNT(*) AS c FROM event_registrations WHERE event_id = ? AND status = ?`,
		)
		.bind(eventId, status)
		.first<{ c: number }>();
	return Number(row?.c ?? 0);
}

export async function getRegistrationCounts(
	db: D1Database,
	eventId: number,
): Promise<{ going: number; waitlisted: number }> {
	const going = await countRegistrationsByStatus(db, eventId, "going");
	const waitlisted = await countRegistrationsByStatus(db, eventId, "waitlisted");
	return { going, waitlisted };
}

export async function getMemberRegistration(
	db: D1Database,
	eventId: number,
	memberId: number,
): Promise<EventRegistrationRow | null> {
	const row = await db
		.prepare(
			`SELECT id, event_id, member_id, guest_name, guest_email, ticket_type_id, status,
       waitlist_position, registered_at FROM event_registrations
       WHERE event_id = ? AND member_id = ? AND status != 'cancelled'`,
		)
		.bind(eventId, memberId)
		.first<Record<string, unknown>>();
	return row ? mapReg(row) : null;
}

export async function memberRsvp(
	db: D1Database,
	event: EventRow,
	memberId: number,
	ticketTypeId: number | null,
): Promise<RsvpResult> {
	const precheck = await getMemberRegistration(db, event.id, memberId);
	if (precheck?.status === "going" || precheck?.status === "waitlisted") {
		return { ok: false, error: "Already registered.", code: "already" };
	}
	if (ticketTypeId != null) {
		const ticket = await getTicketTypeById(db, ticketTypeId);
		if (!ticket || ticket.eventId !== event.id) {
			return { ok: false, error: "Invalid ticket type." };
		}
		const gate = ticketTypeEligible(ticket);
		if (!gate.ok) return { ok: false, error: gate.message, code: gate.code };
	}

	const outcome = await memberRegisterBatch(db, event, memberId, ticketTypeId);
	if (outcome.kind === "already") {
		return { ok: false, error: "Already registered.", code: "already" };
	}
	if (outcome.kind === "full") {
		return { ok: false, error: "Event is full.", code: "full" };
	}
	const reg = await getMemberRegistration(db, event.id, memberId);
	if (!reg) return { ok: false, error: "Failed to register." };
	return { ok: true, registration: reg };
}

export async function guestRsvp(
	db: D1Database,
	event: EventRow,
	guestEmail: string,
	guestName: string | null,
	ticketTypeId: number | null,
): Promise<RsvpResult & { confirmToken?: string }> {
	if (!canGuestRsvp(event)) {
		return { ok: false, error: "Guest RSVP not allowed.", code: "forbidden" };
	}
	const email = guestEmail.trim().toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { ok: false, error: "Valid email required." };
	}
	const dup = await db
		.prepare(
			`SELECT id FROM event_registrations WHERE event_id = ? AND lower(guest_email) = ? AND status != 'cancelled'`,
		)
		.bind(event.id, email)
		.first();
	if (dup) return { ok: false, error: "Already registered with this email.", code: "already" };

	const batchResult = await guestRegisterBatch(
		db,
		event,
		email,
		guestName?.trim() ?? null,
		ticketTypeId,
	);
	if (!batchResult.ok) {
		return { ok: false, error: "Event is full.", code: "full" };
	}
	const { regId, token } = batchResult;
	const row = await db
		.prepare(
			`SELECT id, event_id, member_id, guest_name, guest_email, ticket_type_id, status,
       waitlist_position, registered_at FROM event_registrations WHERE id = ?`,
		)
		.bind(regId)
		.first<Record<string, unknown>>();
	return {
		ok: true,
		registration: mapReg(row!),
		confirmToken: token,
	};
}

export async function cancelMemberRsvp(
	db: D1Database,
	event: EventRow,
	memberId: number,
): Promise<RsvpResult & { promotedRegistrationId?: number }> {
	const existing = await getMemberRegistration(db, event.id, memberId);
	if (!existing) return { ok: false, error: "No registration found." };
	const now = utcIso(new Date());
	let promotedRegistrationId: number | undefined;
	const cancelStmt = db
		.prepare(
			`UPDATE event_registrations SET status = 'cancelled', waitlist_position = NULL, updated_at = ? WHERE id = ?`,
		)
		.bind(now, existing.id);
	const stmts = [cancelStmt];
	if (existing.status === "going") {
		stmts.push(buildPromoteWaitlistStatement(db, event, now));
	}
	const results = await db.batch(stmts);
	if ((results[0]?.meta?.changes ?? 0) === 0) {
		return { ok: false, error: "Could not cancel registration." };
	}
	if (existing.status === "going" && results.length > 1) {
		promotedRegistrationId = await promotedRegistrationIdFromBatch(
			db,
			event.id,
			results[1]!,
			now,
		);
	}
	return {
		ok: true,
		registration: { ...existing, status: "cancelled" },
		promotedRegistrationId,
	};
}

/** FIFO promote in one D1 batch (implicit transaction). */
export async function promoteNextWaitlisted(
	db: D1Database,
	event: EventRow,
): Promise<number | undefined> {
	if (!event.waitlistEnabled) return undefined;
	const now = utcIso(new Date());
	const [res] = await db.batch([buildPromoteWaitlistStatement(db, event, now)]);
	return promotedRegistrationIdFromBatch(db, event.id, res!, now);
}

export function registrationAuditSnapshot(
	reg: EventRegistrationRow | null,
): Record<string, unknown> | null {
	if (!reg) return null;
	return {
		id: reg.id,
		eventId: reg.eventId,
		memberId: reg.memberId,
		guestEmail: reg.guestEmail,
		status: reg.status,
		waitlistPosition: reg.waitlistPosition,
		ticketTypeId: reg.ticketTypeId,
	};
}

export async function getRegistrationById(
	db: D1Database,
	registrationId: number,
): Promise<EventRegistrationRow | null> {
	const row = await db
		.prepare(
			`SELECT id, event_id, member_id, guest_name, guest_email, ticket_type_id, status,
       waitlist_position, registered_at FROM event_registrations WHERE id = ?`,
		)
		.bind(registrationId)
		.first<Record<string, unknown>>();
	return row ? mapReg(row) : null;
}

export async function getRegistrationByCheckinToken(
	db: D1Database,
	token: string,
): Promise<(EventRegistrationRow & { eventSlug: string; eventTitle: string }) | null> {
	const row = await db
		.prepare(
			`SELECT r.id, r.event_id, r.member_id, r.guest_name, r.guest_email, r.ticket_type_id, r.status,
              r.waitlist_position, r.registered_at, e.slug AS event_slug, e.title AS event_title
       FROM event_registrations r
       JOIN events e ON e.id = r.event_id
       WHERE r.checkin_token = ? AND r.status != 'cancelled' LIMIT 1`,
		)
		.bind(token)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const reg = mapReg(row);
	return { ...reg, eventSlug: String(row.event_slug), eventTitle: String(row.event_title) };
}

export async function adminSetRegistrationStatus(
	db: D1Database,
	event: EventRow,
	registrationId: number,
	status: "going" | "waitlisted" | "cancelled",
): Promise<
	| { ok: true; registration: EventRegistrationRow; promotedRegistrationId?: number }
	| { ok: false; error: string }
> {
	const existing = await getRegistrationById(db, registrationId);
	if (!existing || existing.eventId !== event.id) {
		return { ok: false, error: "Registration not found." };
	}
	const now = utcIso(new Date());
	let promotedRegistrationId: number | undefined;

	if (status === "cancelled") {
		const stmts = [
			db
				.prepare(
					`UPDATE event_registrations SET status = 'cancelled', waitlist_position = NULL, updated_at = ? WHERE id = ?`,
				)
				.bind(now, registrationId),
		];
		if (existing.status === "going") {
			stmts.push(buildPromoteWaitlistStatement(db, event, now));
		}
		const results = await db.batch(stmts);
		if (existing.status === "going" && results.length > 1) {
			promotedRegistrationId = await promotedRegistrationIdFromBatch(
				db,
				event.id,
				results[1]!,
				now,
			);
		}
	} else if (status === "waitlisted") {
		const stmts = [
			db
				.prepare(
					`UPDATE event_registrations SET status = 'waitlisted',
           waitlist_position = ${sqlWaitlistPositionSubquery("?")}, registered_at = NULL, updated_at = ?
           WHERE id = ?`,
				)
				.bind(event.id, now, registrationId),
		];
		if (existing.status === "going") {
			stmts.push(buildPromoteWaitlistStatement(db, event, now));
		}
		const results = await db.batch(stmts);
		if (existing.status === "going" && results.length > 1) {
			promotedRegistrationId = await promotedRegistrationIdFromBatch(
				db,
				event.id,
				results[1]!,
				now,
			);
		}
	} else {
		const [res] = await db.batch([
			db
				.prepare(
					`UPDATE event_registrations AS r
           SET status = 'going', waitlist_position = NULL, registered_at = ?, updated_at = ?
           WHERE r.id = ?
           AND EXISTS (
             SELECT 1 FROM events e WHERE e.id = r.event_id
             AND (
               e.capacity IS NULL
               OR r.status = 'going'
               OR (
                 SELECT COUNT(*) FROM event_registrations x
                 WHERE x.event_id = e.id AND x.status = 'going' AND x.id != r.id
               ) < e.capacity
             )
           )`,
				)
				.bind(now, now, registrationId),
		]);
		if ((res?.meta?.changes ?? 0) === 0) {
			return { ok: false, error: "Event is at capacity." };
		}
	}

	const updated = await getRegistrationById(db, registrationId);
	if (!updated) return { ok: false, error: "Failed to load registration." };
	return { ok: true, registration: updated, promotedRegistrationId };
}