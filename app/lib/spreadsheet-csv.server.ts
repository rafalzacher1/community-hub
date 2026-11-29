/** Neutralise CSV formula injection for Excel/Sheets importers. */

const FORMULA_PREFIX = /^[\t\r\n ]*[=+\-@]/;

export function csvEscapeCell(value: string): string {
	let safe = value;
	if (FORMULA_PREFIX.test(safe)) {
		safe = `'${safe}`;
	}
	if (/[",\n\r]/.test(safe)) {
		return `"${safe.replace(/"/g, '""')}"`;
	}
	return safe;
}

export function csvRow(values: string[]): string {
	return values.map(csvEscapeCell).join(",");
}