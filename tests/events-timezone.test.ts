import { describe, expect, it } from "vitest";
import {
	getZonedParts,
	utcToZonedLocalInput,
	zonedLocalInputToUtc,
} from "../app/lib/events/timezone.server";

describe("event timezone round trip", () => {
	it("Europe/London summer and winter", () => {
		const summerLocal = "2025-06-15T14:30";
		const utc = zonedLocalInputToUtc(summerLocal, "Europe/London");
		expect(utcToZonedLocalInput(utc, "Europe/London")).toBe(summerLocal);
	});

	it("Europe/London across DST end (October)", () => {
		const local = "2025-10-26T14:30";
		const utc = zonedLocalInputToUtc(local, "Europe/London");
		expect(utcToZonedLocalInput(utc, "Europe/London")).toBe(local);
		const parts = getZonedParts(new Date(utc), "Europe/London");
		expect(parts.hour).toBe(14);
		expect(parts.minute).toBe(30);
	});
});