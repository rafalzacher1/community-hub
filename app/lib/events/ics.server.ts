import type { EventRow } from "./types";

function icsEscape(text: string): string {
	return text
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\n/g, "\\n");
}

function formatIcsUtc(iso: string): string {
	return iso.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildEventIcs(event: EventRow, calendarUrl?: string): string {
	const lines: string[] = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Community Hub//Events//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		"BEGIN:VEVENT",
		`UID:event-${event.id}@community-hub`,
		`DTSTAMP:${formatIcsUtc(new Date().toISOString())}`,
		`DTSTART:${formatIcsUtc(event.startsAt)}`,
	];

	if (event.endsAt) {
		lines.push(`DTEND:${formatIcsUtc(event.endsAt)}`);
	}

	lines.push(`SUMMARY:${icsEscape(event.title)}`);

	if (event.description) {
		lines.push(`DESCRIPTION:${icsEscape(event.description)}`);
	}

	const location = event.location?.trim() || event.onlineUrl?.trim();
	if (location) {
		lines.push(`LOCATION:${icsEscape(location)}`);
	}

	if (calendarUrl) {
		lines.push(`URL:${icsEscape(calendarUrl)}`);
	}

	lines.push(`STATUS:${event.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`);
	lines.push("END:VEVENT", "END:VCALENDAR");
	return `${lines.join("\r\n")}\r\n`;
}

export function icsResponse(body: string, filename: string): Response {
	return new Response(body, {
		status: 200,
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": `attachment; filename="${filename.replace(/"/g, "")}"`,
			"Cache-Control": "private, max-age=300",
		},
	});
}