export function formatEventInTimeZone(utcIso: string, timeZone: string): string {
	const d = new Date(utcIso);
	return new Intl.DateTimeFormat("en-GB", {
		timeZone,
		dateStyle: "medium",
		timeStyle: "short",
	}).format(d);
}