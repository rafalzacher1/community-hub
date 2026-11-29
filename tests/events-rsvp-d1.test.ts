import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { checkInByToken } from "../app/lib/events/checkin.server";
import { memberRsvp, cancelMemberRsvp } from "../app/lib/events/rsvp.server";
import type { EventRow } from "../app/lib/events/types";

describe("RSVP on local D1 (wrangler)", () => {
	let db: D1Database;
	let dispose: () => Promise<void>;
	let eventId = 0;
	const slug = `rsvp-d1-${Date.now()}`;

	const eventRow = (): EventRow => ({
		id: eventId,
		slug,
		title: "D1 RSVP",
		description: null,
		startsAt: "2027-01-01T12:00:00.000Z",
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
	});

	beforeAll(async () => {
		const proxy = await getPlatformProxy({
			configPath: "./wrangler.jsonc",
			persist: { path: ".wrangler/state/v3" },
		});
		db = proxy.env.DB;
		dispose = proxy.dispose;

		const memberCheck = await db
			.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='members'`)
			.first();
		if (!memberCheck) {
			throw new Error("Local D1 schema missing; run schema.sql against community_hub first.");
		}

		const ev = await db
			.prepare(
				`INSERT INTO events (slug, title, starts_at, capacity, waitlist_enabled, allow_guests, visibility, status)
         VALUES (?, 'D1 test', '2027-01-01T12:00:00Z', 1, 1, 1, 'public', 'published')`,
			)
			.bind(slug)
			.run();
		eventId = Number(ev.meta.last_row_id);

		await db.batch([
			db
				.prepare(
					`INSERT OR IGNORE INTO members (id, email, password_hash, display_name) VALUES (901, 'd1a@example.test', 'hash', 'D1 A')`,
				)
				.bind(),
			db
				.prepare(
					`INSERT OR IGNORE INTO members (id, email, password_hash, display_name) VALUES (902, 'd1b@example.test', 'hash', 'D1 B')`,
				)
				.bind(),
		]);
	}, 60_000);

	afterAll(async () => {
		if (eventId) {
			await db
				.prepare(`DELETE FROM event_registrations WHERE event_id = ?`)
				.bind(eventId)
				.run();
			await db.prepare(`DELETE FROM events WHERE id = ?`).bind(eventId).run();
		}
		await dispose?.();
	});

	it("batch RSVP keeps at most one going seat", async () => {
		const ev = eventRow();
		const r1 = await memberRsvp(db, ev, 901, null);
		const r2 = await memberRsvp(db, ev, 902, null);
		expect(r1.ok && r1.registration.status).toBe("going");
		expect(r2.ok && r2.registration.status).toBe("waitlisted");
		const count = await db
			.prepare(
				`SELECT COUNT(*) AS c FROM event_registrations WHERE event_id = ? AND status = 'going'`,
			)
			.bind(eventId)
			.first<{ c: number }>();
		expect(Number(count?.c ?? 0)).toBe(1);
		await cancelMemberRsvp(db, ev, 901);
		const row = await db
			.prepare(`SELECT status FROM event_registrations WHERE event_id = ? AND member_id = 902`)
			.bind(eventId)
			.first<{ status: string }>();
		expect(row?.status).toBe("going");
	});

	it("token check-in does not double-check", async () => {
		const slug2 = `rsvp-chk-${Date.now()}`;
		const ins = await db
			.prepare(
				`INSERT INTO events (slug, title, starts_at, capacity, visibility, status)
         VALUES (?, 'D1 chk', '2027-06-01T12:00:00Z', 10, 'public', 'published')`,
			)
			.bind(slug2)
			.run();
		const eid = Number(ins.meta.last_row_id);
		const ev: EventRow = {
			...eventRow(),
			id: eid,
			slug: slug2,
		};
		const rsvp = await memberRsvp(db, ev, 901, null);
		expect(rsvp.ok).toBe(true);
		const reg = await db
			.prepare(
				`SELECT checkin_token FROM event_registrations WHERE event_id = ? AND member_id = 901`,
			)
			.bind(eid)
			.first<{ checkin_token: string }>();
		const token = String(reg?.checkin_token ?? "");
		const first = await checkInByToken(db, eid, token, 901);
		expect(first.ok).toBe(true);
		const second = await checkInByToken(db, eid, token, 901);
		expect(second.ok).toBe(false);
		await db.prepare(`DELETE FROM event_registrations WHERE event_id = ?`).bind(eid).run();
		await db.prepare(`DELETE FROM events WHERE id = ?`).bind(eid).run();
	});
});