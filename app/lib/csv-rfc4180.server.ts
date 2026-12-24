/** RFC 4180-style CSV parsing (quotes, escaped quotes, embedded commas/newlines, UTF-8 BOM). */

export function stripUtf8Bom(text: string): string {
	return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseCsvRows(text: string): string[][] {
	const input = stripUtf8Bom(text.replace(/\r\n/g, "\n").replace(/\r/g, "\n"));
	const rows: string[][] = [];
	let row: string[] = [];
	let field = "";
	let i = 0;
	let inQuotes = false;

	while (i < input.length) {
		const ch = input[i]!;
		if (inQuotes) {
			if (ch === '"') {
				if (input[i + 1] === '"') {
					field += '"';
					i += 2;
					continue;
				}
				inQuotes = false;
				i += 1;
				continue;
			}
			field += ch;
			i += 1;
			continue;
		}
		if (ch === '"') {
			inQuotes = true;
			i += 1;
			continue;
		}
		if (ch === ",") {
			row.push(field);
			field = "";
			i += 1;
			continue;
		}
		if (ch === "\n") {
			row.push(field);
			rows.push(row);
			row = [];
			field = "";
			i += 1;
			continue;
		}
		field += ch;
		i += 1;
	}
	row.push(field);
	if (row.length > 1 || row[0] !== "" || rows.length > 0) {
		rows.push(row);
	}
	while (rows.length > 0 && rows[rows.length - 1]!.every((c) => c === "")) {
		rows.pop();
	}
	return rows;
}

export function parseCsvRecords(text: string): { headers: string[]; records: Record<string, string>[] } {
	const rows = parseCsvRows(text);
	if (rows.length === 0) {
		return { headers: [], records: [] };
	}
	const headers = rows[0]!.map((h) => h.trim());
	const records: Record<string, string>[] = [];
	for (let li = 1; li < rows.length; li++) {
		const cells = rows[li]!;
		const rec: Record<string, string> = {};
		for (let c = 0; c < headers.length; c++) {
			const key = headers[c] ?? `column_${c}`;
			rec[key] = cells[c] ?? "";
		}
		records.push(rec);
	}
	return { headers, records };
}