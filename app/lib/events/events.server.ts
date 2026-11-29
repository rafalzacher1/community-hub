import { utcIso } from "../membership/dates.server";
import { sanitizeEventDescription } from "./sanitize.server";
import {
	isValidIanaTimeZone,
	zonedLocalInputToUtc,
} from "./timezone.server";
import type { EventRow, EventStatus, EventUpsertInput, EventVisibility } from "./types";
import { EVENT_STATUSES, EVENT_VISIBILITIES } from "./types";

function slugify(title: string): string {
	return (
		title
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "")
			.slice(0, 80) || "event"
	);
}

function mapRow(row: Record<string, unknown>, tierIds: number[]): EventRow {
	return {
		id: Number(row.id),
		slug: String(row.slug),
		title: String(row.title),
		description: row.description != null ? String(row.description) : null,
		startsAt: String(row.starts_at),
		endsAt: row.ends_at != null ? String(row.ends_at) : null,
		timezone: String(row.timezone ?? "UTC"),
		location: row.location != null ? String(row.location) : null,
		onlineUrl: row.online_url != null ? String(row.online_url) : null,
		capacity: row.capacity != null ? Number(row.capacity) : null,
		waitlistEnabled: Boolean(Number(row.waitlist_enabled ?? 0)),
		allowGuests: Boolean(Number(row.allow_guests ?? 0)),
		reminderHoursBefore: Number(row.reminder_hours_before ?? 24),
		visibility: String(row.visibility) as EventVisibility,
		groupId: row.group_id != null ? Number(row.group_id) : null,
		registrationOpensAt:
			row.registration_opens_at != null ? String(row.registration_opens_at) : null,
		registrationClosesAt:
			row.registration_closes_at != null ? String(row.registration_closes_at) : null,
		status: String(row.status) as EventStatus,
		archivedAt: row.archived_at != null ? String(row.archived_at) : null,
		createdBy: row.created_by != null ? Number(row.created_by) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
		tierTypeIds: tierIds,
	};
}

async function loadTierIds(db: D1Database, eventId: number): Promise<number[]> {
	const { results } = await db
		.prepare(
			"SELECT membership_type_id FROM event_access WHERE event_id = ? ORDER BY membership_type_id",
		)
		.bind(eventId)
		.all<{ membership_type_id: number }>();
	return (results ?? []).map((r) => Number(r.membership_type_id));
}

async function replaceTierRules(
	db: D1Database,
	eventId: number,
	ids: number[],
): Promise<void> {
	await db.prepare("DELETE FROM event_access WHERE event_id = ?").bind(eventId).run();
	for (const typeId of ids) {
		await db
			.prepare(
				"INSERT INTO event_access (event_id, membership_type_id) VALUES (?, ?)",
			)
			.bind(eventId, typeId)
			.run();
	}
}

function parseUtcOptional(
	local: string | null | undefined,
	timeZone: string,
): string | null {
	if (!local?.trim()) return null;
	return zonedLocalInputToUtc(local.trim(), timeZone);
}

function validateInput(
	input: EventUpsertInput,
): { ok: true } | { ok: false; error: string } {
	if (!input.title.trim()) return { ok: false, error: "Title is required." };
	if (!EVENT_VISIBILITIES.includes(input.visibility)) {
		return { ok: false, error: "Invalid visibility." };
	}
	if (!isValidIanaTimeZone(input.timezone)) {
		return { ok: false, error: "Invalid time zone." };
	}
	if (input.status && !EVENT_STATUSES.includes(input.status)) {
		return { ok: false, error: "Invalid status." };
	}
	if (input.visibility === "group" && input.groupId == null) {
		return { ok: false, error: "Group is required for group-only visibility." };
	}
	if (input.visibility === "tiers" && !(input.tierTypeIds?.length ?? 0)) {
		return { ok: false, error: "Select at least one tier for tier-restricted events." };
	}
	try {
		zonedLocalInputToUtc(input.startsAtLocal, input.timezone);
		if (input.endsAtLocal) {
			zonedLocalInputToUtc(input.endsAtLocal, input.timezone);
		}
	} catch {
		return { ok: false, error: "Invalid start or end date/time." };
	}
	return { ok: true };
}

export async function getEventById(
	db: D1Database,
	id: number,
): Promise<EventRow | null> {
	const row = await db
		.prepare(
			`SELECT id, slug, title, description, starts_at, ends_at, timezone, location, online_url,
              capacity, waitlist_enabled, allow_guests, reminder_hours_before,
              visibility, group_id, registration_opens_at, registration_closes_at,
              status, archived_at, created_by, created_at, updated_at
       FROM events WHERE id = ?`,
		)
		.bind(id)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const tierIds = await loadTierIds(db, id);
	return mapRow(row, tierIds);
}

export async function getEventBySlug(
	db: D1Database,
	slug: string,
): Promise<EventRow | null> {
	const row = await db
		.prepare(
			`SELECT id, slug, title, description, starts_at, ends_at, timezone, location, online_url,
              capacity, waitlist_enabled, allow_guests, reminder_hours_before,
              visibility, group_id, registration_opens_at, registration_closes_at,
              status, archived_at, created_by, created_at, updated_at
       FROM events WHERE slug = ?`,
		)
		.bind(slug)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const id = Number(row.id);
	const tierIds = await loadTierIds(db, id);
	return mapRow(row, tierIds);
}

export async function listEventsRaw(db: D1Database): Promise<EventRow[]> {
	const { results } = await db
		.prepare(
			`SELECT id, slug, title, description, starts_at, ends_at, timezone, location, online_url,
              capacity, waitlist_enabled, allow_guests, reminder_hours_before,
              visibility, group_id, registration_opens_at, registration_closes_at,
              status, archived_at, created_by, created_at, updated_at
       FROM events ORDER BY starts_at ASC`,
		)
		.all<Record<string, unknown>>();
	const rows: EventRow[] = [];
	for (const row of results ?? []) {
		const tierIds = await loadTierIds(db, Number(row.id));
		rows.push(mapRow(row, tierIds));
	}
	return rows;
}

export function eventAuditSnapshot(event: EventRow): Record<string, unknown> {
	return {
		id: event.id,
		slug: event.slug,
		title: event.title,
		visibility: event.visibility,
		status: event.status,
		groupId: event.groupId,
		startsAt: event.startsAt,
		endsAt: event.endsAt,
		timezone: event.timezone,
		capacity: event.capacity,
		tierTypeIds: event.tierTypeIds,
		archivedAt: event.archivedAt,
	};
}

export async function createEvent(
	db: D1Database,
	input: EventUpsertInput,
	createdBy: number,
): Promise<{ ok: true; event: EventRow } | { ok: false; error: string }> {
	const valid = validateInput(input);
	if (!valid.ok) return valid;
	const startsAt = zonedLocalInputToUtc(input.startsAtLocal, input.timezone);
	const endsAt = parseUtcOptional(input.endsAtLocal ?? null, input.timezone);
	const opens = parseUtcOptional(input.registrationOpensAtLocal ?? null, input.timezone);
	const closes = parseUtcOptional(input.registrationClosesAtLocal ?? null, input.timezone);
	const slug = input.slug?.trim() || slugify(input.title);
	const now = utcIso(new Date());
	const status: EventStatus = input.status ?? "draft";
	const res = await db
		.prepare(
			`INSERT INTO events (slug, title, description, starts_at, ends_at, timezone, location, online_url,
         capacity, waitlist_enabled, allow_guests, reminder_hours_before, visibility, group_id,
         registration_opens_at, registration_closes_at, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			slug,
			input.title.trim(),
			sanitizeEventDescription(input.description ?? ""),
			startsAt,
			endsAt,
			input.timezone,
			input.location?.trim() ?? null,
			input.onlineUrl?.trim() ?? null,
			input.capacity ?? null,
			input.waitlistEnabled ? 1 : 0,
			input.allowGuests ? 1 : 0,
			input.reminderHoursBefore ?? 24,
			input.visibility,
			input.groupId ?? null,
			opens,
			closes,
			status,
			createdBy,
			now,
			now,
		)
		.run();
	const id = Number(res.meta.last_row_id);
	await replaceTierRules(db, id, input.tierTypeIds ?? []);
	const event = await getEventById(db, id);
	if (!event) return { ok: false, error: "Failed to load event." };
	return { ok: true, event };
}

export async function updateEvent(
	db: D1Database,
	eventId: number,
	input: EventUpsertInput,
): Promise<{ ok: true; event: EventRow } | { ok: false; error: string }> {
	const existing = await getEventById(db, eventId);
	if (!existing) return { ok: false, error: "Event not found." };
	const valid = validateInput(input);
	if (!valid.ok) return valid;
	const startsAt = zonedLocalInputToUtc(input.startsAtLocal, input.timezone);
	const endsAt = parseUtcOptional(input.endsAtLocal ?? null, input.timezone);
	const opens = parseUtcOptional(input.registrationOpensAtLocal ?? null, input.timezone);
	const closes = parseUtcOptional(input.registrationClosesAtLocal ?? null, input.timezone);
	const slug = input.slug?.trim() || existing.slug;
	const now = utcIso(new Date());
	const status: EventStatus = input.status ?? existing.status;
	await db
		.prepare(
			`UPDATE events SET slug = ?, title = ?, description = ?, starts_at = ?, ends_at = ?, timezone = ?,
         location = ?, online_url = ?, capacity = ?, waitlist_enabled = ?, allow_guests = ?,
         reminder_hours_before = ?, visibility = ?, group_id = ?,
         registration_opens_at = ?, registration_closes_at = ?, status = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(
			slug,
			input.title.trim(),
			sanitizeEventDescription(input.description ?? ""),
			startsAt,
			endsAt,
			input.timezone,
			input.location?.trim() ?? null,
			input.onlineUrl?.trim() ?? null,
			input.capacity ?? null,
			(input.waitlistEnabled ?? existing.waitlistEnabled) ? 1 : 0,
			(input.allowGuests ?? existing.allowGuests) ? 1 : 0,
			input.reminderHoursBefore ?? existing.reminderHoursBefore,
			input.visibility,
			input.groupId ?? null,
			opens,
			closes,
			status,
			now,
			eventId,
		)
		.run();
	await replaceTierRules(db, eventId, input.tierTypeIds ?? []);
	const event = await getEventById(db, eventId);
	if (!event) return { ok: false, error: "Failed to load event." };
	return { ok: true, event };
}

export async function setEventStatus(
	db: D1Database,
	eventId: number,
	status: EventStatus,
): Promise<{ ok: true; event: EventRow } | { ok: false; error: string }> {
	const existing = await getEventById(db, eventId);
	if (!existing) return { ok: false, error: "Event not found." };
	const now = utcIso(new Date());
	await db
		.prepare("UPDATE events SET status = ?, updated_at = ? WHERE id = ?")
		.bind(status, now, eventId)
		.run();
	const event = await getEventById(db, eventId);
	if (!event) return { ok: false, error: "Failed to load event." };
	return { ok: true, event };
}

export async function archiveEvent(
	db: D1Database,
	eventId: number,
): Promise<{ ok: true; event: EventRow } | { ok: false; error: string }> {
	const now = utcIso(new Date());
	await db
		.prepare(
			"UPDATE events SET archived_at = ?, status = 'cancelled', updated_at = ? WHERE id = ?",
		)
		.bind(now, now, eventId)
		.run();
	const event = await getEventById(db, eventId);
	if (!event) return { ok: false, error: "Event not found." };
	return { ok: true, event };
}