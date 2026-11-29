export function isValidIanaTimeZone(timeZone: string): boolean {
	if (!timeZone.trim()) return false;
	try {
		Intl.DateTimeFormat(undefined, { timeZone });
		return true;
	} catch {
		return false;
	}
}

export type ZonedParts = {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
};

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
	const f = new Intl.DateTimeFormat("en-US", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
	const p = Object.fromEntries(
		f.formatToParts(date).map((x) => [x.type, x.value]),
	);
	return {
		year: Number(p.year),
		month: Number(p.month),
		day: Number(p.day),
		hour: Number(p.hour === "24" ? 0 : p.hour),
		minute: Number(p.minute),
	};
}

/** Milliseconds to add to UTC instant so wall fields in `timeZone` match `date`'s UTC fields (approx). */
function getOffsetMs(utcMs: number, timeZone: string): number {
	const d = new Date(utcMs);
	const z = getZonedParts(d, timeZone);
	const asIfUtc = Date.UTC(
		z.year,
		z.month - 1,
		z.day,
		z.hour,
		z.minute,
		d.getUTCSeconds(),
		d.getUTCMilliseconds(),
	);
	return asIfUtc - utcMs;
}

/** Parse `YYYY-MM-DDTHH:mm` wall time in `timeZone` to UTC ISO. */
export function zonedLocalInputToUtc(
	localDateTime: string,
	timeZone: string,
): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localDateTime.trim());
	if (!m) {
		throw new Error("Invalid local datetime");
	}
	const year = Number(m[1]);
	const month = Number(m[2]);
	const day = Number(m[3]);
	const hour = Number(m[4]);
	const minute = Number(m[5]);
	const naiveUtc = Date.UTC(year, month - 1, day, hour, minute);
	let utc = naiveUtc - getOffsetMs(naiveUtc, timeZone);
	for (let i = 0; i < 3; i++) {
		const next = naiveUtc - getOffsetMs(utc, timeZone);
		if (next === utc) break;
		utc = next;
	}
	return new Date(utc).toISOString();
}

export function utcToZonedLocalInput(utcIso: string, timeZone: string): string {
	const parts = getZonedParts(new Date(utcIso), timeZone);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}
