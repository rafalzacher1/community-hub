import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyEventRsvpTestSchema, sqliteAsD1 } from "./helpers/sqlite-d1";
import {
	checkInByToken,
	checkInRegistration,
	markRegistrationNoShow,
} from "../app/lib/events/checkin.server";
import type { EventRow } from "../app/lib/events/types";

describe("event check-in (sqlite)", () => {
	let sqlite: DatabaseSync;
	let db: D1Database;
	let eventId = 0;
	const token = "checkin-token-fixed";

	const event = (): EventRow => ({
		id: eventId,
		slug: "chk",
		title: "Check-in test",
		description: null,
		startsAt: "2030-01-01T12:00:00.000Z",
		endsAt: "2030-01-01T14:00:00.000Z",
		timezone: "UTC",
		location: null,
		onlineUrl: null,
		capacity: 10,
		waitlistEnabled: false,
		allowGuests: false,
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

	beforeEach(() => {
		sqlite = new DatabaseSync(":memory:");
		applyEventRsvpTestSchema(sqlite);
		db = sqliteAsD1(sqlite);
		const ev = sqlite
			.prepare(
				`INSERT INTO events (slug, title, starts_at, ends_at, capacity, visibility, status)
         VALUES ('chk', 'T', '2030-01-01T12:00:00Z', '2030-01-01T14:00:00Z', 10, 'public', 'published')`,
			)
			.run();
		eventId = Number(ev.lastInsertRowid);
		sqlite
			.prepare(
				`INSERT INTO event_registrations
       (event_id, member_id, status, checkin_token, registered_at)
       VALUES (?, 1, 'going', ?, datetime('now'))`,
			)
			.run(eventId, token);
	});

	afterEach(() => {
		sqlite.close();
	});

	it("rejects double check-in", async () => {
		const first = await checkInByToken(db, eventId, token, 99);
		expect(first.ok).toBe(true);
		const second = await checkInByToken(db, eventId, token, 99);
		expect(second.ok).toBe(false);
		if (!second.ok) expect(second.code).toBe("already");
	});

	it("guards manual check-in by status", async () => {
		const idRow = sqlite
			.prepare(`SELECT id FROM event_registrations WHERE event_id = ?`)
			.get(eventId) as { id: number };
		const id = Number(idRow.id);
		const ok = await checkInRegistration(db, eventId, id, 1);
		expect(ok.ok).toBe(true);
		const dup = await checkInRegistration(db, eventId, id, 1);
		expect(dup.ok).toBe(false);
	});

	it("marks no-show only after event end", async () => {
		const idRow = sqlite
			.prepare(`SELECT id FROM event_registrations WHERE event_id = ?`)
			.get(eventId) as { id: number };
		const id = Number(idRow.id);
		const early = await markRegistrationNoShow(db, event(), id);
		expect(early.ok).toBe(false);
		const ended: EventRow = {
			...event(),
			startsAt: "2020-01-01T12:00:00.000Z",
			endsAt: "2020-01-01T14:00:00.000Z",
		};
		const late = await markRegistrationNoShow(db, ended, id);
		expect(late.ok).toBe(true);
	});
});