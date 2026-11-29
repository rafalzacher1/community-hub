import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { permissionUser } from "../app/lib/permissions";
import {
	canGuestRsvp,
	canMemberRsvp,
	cancelMemberRsvp,
	guestRsvp,
	memberRsvp,
} from "../app/lib/events/rsvp.server";
import {
	notifyWaitlistPromotion,
	runEventRemindersCron,
} from "../app/lib/events/event-reminders.server";
import type { EventRow } from "../app/lib/events/types";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import { applyEventRsvpTestSchema, sqliteAsD1 } from "./helpers/sqlite-d1";

function eventRow(overrides: Partial<EventRow> = {}): EventRow {
	return {
		id: 1,
		slug: "evt",
		title: "Test",
		description: null,
		startsAt: "2026-06-01T18:00:00.000Z",
		endsAt: null,
		timezone: "UTC",
		location: null,
		onlineUrl: null,
		capacity: 1,
		waitlistEnabled: true,
		allowGuests: true,
		reminderHoursBefore: 24,
		visibility: "public",
		groupId: null,
		registrationOpensAt: null,
		registrationClosesAt: null,
		status: "published",
		archivedAt: null,
		createdBy: null,
		createdAt: "",
		updatedAt: "",
		tierTypeIds: [],
		...overrides,
	};
}

describe("RSVP eligibility", () => {
	const ctx = { userTierTypeId: null, memberGroupIds: [] as string[] };
	const active = permissionUser({
		id: 1,
		site_role: "member",
		account_status: "active",
		membership_status: "active",
		group_roles: {},
	});

	it("refuses members-only event for lapsed member", () => {
		const lapsed = permissionUser({
			id: 2,
			site_role: "member",
			account_status: "active",
			membership_status: "lapsed",
			group_roles: {},
		});
		const e = eventRow({ visibility: "members" });
		expect(canMemberRsvp(lapsed, e, ctx)).toBe(false);
	});

	it("guest can only RSVP public events with allowGuests", () => {
		expect(canGuestRsvp(eventRow())).toBe(true);
		expect(canGuestRsvp(eventRow({ visibility: "members" }))).toBe(false);
		expect(canGuestRsvp(eventRow({ allowGuests: false }))).toBe(false);
	});

	it("active member can RSVP members-only", () => {
		expect(canMemberRsvp(active, eventRow({ visibility: "members" }), ctx)).toBe(true);
	});
});

describe("capacity and waitlist (sqlite)", () => {
	let sqlite: DatabaseSync;
	let db: D1Database;

	beforeEach(() => {
		sqlite = new DatabaseSync(":memory:");
		applyEventRsvpTestSchema(sqlite);
		db = sqliteAsD1(sqlite);
		sqlite.prepare(
			`INSERT INTO events (id, slug, title, starts_at, capacity, waitlist_enabled, visibility, status)
       VALUES (1, 'e', 'E', '2026-06-01T18:00:00Z', 1, 1, 'public', 'published')`,
		).run();
		sqlite.prepare(`INSERT INTO members (id, email) VALUES (1, 'a@test'), (2, 'b@test')`).run();
	});

	afterEach(() => {
		sqlite.close();
	});

	it("does not double-book the last seat when capacity is one", async () => {
		const ev = eventRow();
		sqlite.prepare(`INSERT INTO members (id, email) VALUES (3, 'c@test')`).run();
		const r1 = await memberRsvp(db, ev, 1, null);
		const r2 = await memberRsvp(db, ev, 2, null);
		expect(r1.ok && r1.registration.status).toBe("going");
		expect(r2.ok && r2.registration.status).toBe("waitlisted");
		const third = await memberRsvp(db, ev, 3, null);
		expect(third.ok && third.registration.status).toBe("waitlisted");
		const goingCount = sqlite
			.prepare(`SELECT COUNT(*) AS c FROM event_registrations WHERE status = 'going'`)
			.get() as { c: number };
		expect(Number(goingCount.c)).toBe(1);
	});

	it("promotes FIFO and sends promotion email once", async () => {
		const ev = eventRow({ capacity: 1, waitlistEnabled: true });
		await memberRsvp(db, ev, 1, null);
		await memberRsvp(db, ev, 2, null);
		sqlite
			.prepare(
				`INSERT INTO email_templates (key, subject, body_md) VALUES ('event_waitlist_promoted', 'S', 'B')`,
			)
			.run();
		const sends: string[] = [];
		setMailTransportForTests({
			async send() {
				sends.push("mail");
				return { ok: true, logId: 1 };
			},
		});
		await cancelMemberRsvp(db, ev, 1);
		const row = sqlite
			.prepare(`SELECT id, status FROM event_registrations WHERE member_id = 2`)
			.get() as { id: number; status: string };
		expect(row.status).toBe("going");
		await notifyWaitlistPromotion(db, ev, row.id, "https://example.test");
		expect(sends).toHaveLength(1);
		await notifyWaitlistPromotion(db, ev, row.id, "https://example.test");
		expect(sends).toHaveLength(1);
		setMailTransportForTests(null);
	});

	it("sends event reminder once per attendee", async () => {
		sqlite
			.prepare(
				`UPDATE events SET starts_at = ?, reminder_hours_before = 24 WHERE id = 1`,
			)
			.run(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
		sqlite
			.prepare(`INSERT INTO email_templates (key, subject, body_md) VALUES ('event_reminder_1d', 'R', 'Body')`)
			.run();
		sqlite
			.prepare(
				`INSERT INTO event_registrations (event_id, member_id, status, registered_at)
       VALUES (1, 1, 'going', datetime('now'))`,
			)
			.run();
		const sends: string[] = [];
		setMailTransportForTests({
			async send() {
				sends.push("reminder");
				return { ok: true, logId: 2 };
			},
		});
		const now = new Date();
		const r1 = await runEventRemindersCron(db, {
			baseUrl: "https://example.test",
			now,
		});
		expect(r1.sent).toBe(1);
		const r2 = await runEventRemindersCron(db, {
			baseUrl: "https://example.test",
			now,
		});
		expect(r2.sent).toBe(0);
		expect(sends).toHaveLength(1);
		setMailTransportForTests(null);
	});

	it("respects waitlist order on promotion", async () => {
		const ev = eventRow({ capacity: 1 });
		await memberRsvp(db, ev, 1, null);
		await guestRsvp(db, ev, "g1@example.test", "G1", null);
		await guestRsvp(db, ev, "g2@example.test", "G2", null);
		await cancelMemberRsvp(db, ev, 1);
		const first = sqlite
			.prepare(
				`SELECT guest_email, status FROM event_registrations WHERE guest_email = 'g1@example.test'`,
			)
			.get() as { status: string };
		const second = sqlite
			.prepare(
				`SELECT guest_email, status FROM event_registrations WHERE guest_email = 'g2@example.test'`,
			)
			.get() as { status: string };
		expect(first.status).toBe("going");
		expect(second.status).toBe("waitlisted");
	});
});