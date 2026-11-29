import { describe, expect, it } from "vitest";
import { csvEscapeCell, csvRow } from "../app/lib/spreadsheet-csv.server";

describe("spreadsheet CSV neutralisation", () => {
	it("prefixes formula-like cells", () => {
		expect(csvEscapeCell("=1+1")).toBe("'=1+1");
		expect(csvEscapeCell("+cmd|")).toBe("'+cmd|");
		expect(csvEscapeCell("@sum(A1)")).toBe("'@sum(A1)");
	});

	it("quotes cells with commas", () => {
		expect(csvRow(["normal", "a,b"])).toBe('normal,"a,b"');
	});
});