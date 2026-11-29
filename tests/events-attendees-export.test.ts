import { describe, expect, it } from "vitest";
import { buildAttendeesCsv } from "../app/lib/events/attendees-export.server";
import type { AttendeeListRow } from "../app/lib/events/checkin.server";

describe("attendee CSV export", () => {
	it("neutralises dangerous email cells", () => {
		const row: AttendeeListRow = {
			id: 1,
			eventId: 1,
			memberId: null,
			guestName: "Eve",
			guestEmail: "evil@example.test",
			ticketTypeId: null,
			status: "going",
			waitlistPosition: null,
			registeredAt: null,
			displayName: "=cmd",
			email: "+evil@example.test",
			checkedInAt: null,
			checkedInBy: null,
			checkinToken: null,
		};
		const csv = buildAttendeesCsv([row]);
		expect(csv).toContain("'=cmd");
		expect(csv).toContain("'+evil@example.test");
	});
});