import { csvRow } from "../spreadsheet-csv.server";
import type { AttendeeListRow } from "./checkin.server";

export const ATTENDEE_CSV_HEADERS = [
	"registration_id",
	"status",
	"name",
	"email",
	"guest",
	"checked_in_at",
] as const;

export function buildAttendeesCsv(rows: AttendeeListRow[]): string {
	const lines = [csvRow([...ATTENDEE_CSV_HEADERS])];
	for (const r of rows) {
		const name = r.displayName ?? "";
		const email = r.email ?? "";
		lines.push(
			csvRow([
				String(r.id),
				r.status,
				name,
				email,
				r.memberId == null ? "yes" : "no",
				r.checkedInAt ?? "",
			]),
		);
	}
	return `${lines.join("\n")}\n`;
}