import { buildPermissionUser } from "../auth.server";
import type { PermissionUser } from "../permissions";
import {
	canViewEvent,
	eventQualifiesForMemberList,
	loadEventViewerContext,
	type EventViewerContext,
} from "./access.server";
import { listEventsRaw } from "./events.server";
import { buildEventIcs } from "./ics.server";
import type { EventRow } from "./types";

export async function loadMemberPermissionUser(
	db: D1Database,
	memberId: number,
): Promise<PermissionUser | null> {
	const row = await db
		.prepare(`SELECT id, site_role, status FROM members WHERE id = ?`)
		.bind(memberId)
		.first<{ id: number; site_role: string; status: string }>();
	if (!row) return null;
	return buildPermissionUser(db, {
		id: row.id,
		siteRole: row.site_role as "member" | "site_admin",
		status: row.status,
	});
}

async function memberRegisteredSlugs(
	db: D1Database,
	memberId: number,
): Promise<Set<string>> {
	const { results } = await db
		.prepare(
			`SELECT e.slug FROM event_registrations r
       JOIN events e ON e.id = r.event_id
       WHERE r.member_id = ? AND r.status IN ('going', 'waitlisted', 'checked_in')`,
		)
		.bind(memberId)
		.all<{ slug: string }>();
	return new Set((results ?? []).map((r) => r.slug));
}

export function eventIncludedInPersonalFeed(
	user: PermissionUser,
	event: EventRow,
	ctx: EventViewerContext,
	registered: Set<string>,
): boolean {
	if (registered.has(event.slug)) return true;
	if (!eventQualifiesForMemberList(user, event, ctx)) return false;
	return canViewEvent(user, event, ctx);
}

export async function listPersonalFeedEvents(
	db: D1Database,
	memberId: number,
): Promise<EventRow[]> {
	const user = await loadMemberPermissionUser(db, memberId);
	if (!user) return [];
	const ctx = await loadEventViewerContext(db, memberId);
	const registered = await memberRegisteredSlugs(db, memberId);
	const now = Date.now();
	const all = await listEventsRaw(db);
	return all
		.filter(
			(e) =>
				e.status === "published" &&
				!e.archivedAt &&
				new Date(e.startsAt).getTime() >= now - 86400000 &&
				eventIncludedInPersonalFeed(user, e, ctx, registered),
		)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function buildPersonalFeedIcs(events: EventRow[]): string {
	const lines: string[] = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Community Hub//Member Feed//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		"X-WR-CALNAME:My Community events",
	];
	for (const event of events) {
		const block = buildEventIcs(event).trim().split("\r\n");
		const vevent = block.slice(
			block.findIndex((l) => l === "BEGIN:VEVENT"),
			block.findIndex((l) => l === "END:VEVENT") + 1,
		);
		lines.push(...vevent);
	}
	lines.push("END:VCALENDAR");
	return `${lines.join("\r\n")}\r\n`;
}