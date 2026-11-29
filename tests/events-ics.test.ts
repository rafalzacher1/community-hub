import { describe, expect, it } from "vitest";
import { buildEventIcs } from "../app/lib/events/ics.server";
import type { EventRow } from "../app/lib/events/types";

const sample: EventRow = {
	id: 1,
	slug: "ics-test",
	title: "Town hall",
	description: "Agenda; notes",
	startsAt: "2027-06-01T18:00:00.000Z",
	endsAt: "2027-06-01T19:30:00.000Z",
	timezone: "Europe/London",
	location: "Hall A",
	onlineUrl: null,
	capacity: 50,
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
};

describe("event ICS", () => {
	it("builds VCALENDAR with escaped description", () => {
		const ics = buildEventIcs(sample);
		expect(ics).toContain("BEGIN:VCALENDAR");
		expect(ics).toContain("SUMMARY:Town hall");
		expect(ics).toContain("DESCRIPTION:Agenda\\; notes");
		expect(ics).toContain("DTEND:20270601T193000Z");
	});
});