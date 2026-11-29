import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { applyEventRsvpTestSchema, sqliteAsD1 } from "./helpers/sqlite-d1";
import {
	getCalendarTokenForMember,
	getMemberIdByCalendarToken,
	regenerateCalendarToken,
} from "../app/lib/events/calendar-tokens.server";

describe("calendar feed tokens", () => {
	it("regenerate invalidates prior token", async () => {
		const sqlite = new DatabaseSync(":memory:");
		applyEventRsvpTestSchema(sqlite);
		const db = sqliteAsD1(sqlite);
		sqlite
			.prepare(`INSERT INTO members (id, email) VALUES (7, 'cal@example.test')`)
			.run();

		const first = await getCalendarTokenForMember(db, 7);
		const memberA = await getMemberIdByCalendarToken(db, first.token);
		expect(memberA).toBe(7);

		const second = await regenerateCalendarToken(db, 7);
		expect(second.token).not.toBe(first.token);
		const old = await getMemberIdByCalendarToken(db, first.token);
		expect(old).toBeNull();
		const memberB = await getMemberIdByCalendarToken(db, second.token);
		expect(memberB).toBe(7);

		sqlite.close();
	});
});