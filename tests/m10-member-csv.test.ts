import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { AuditAction, writeAudit } from "../app/lib/audit.server";
import { parseCsvRecords, parseCsvRows } from "../app/lib/csv-rfc4180.server";
import { buildMemberExportCsv } from "../app/lib/members/member-csv-export.server";
import {
	commitMemberCsvImport,
	previewMemberCsvImport,
} from "../app/lib/members/member-csv-import.server";
import { applyM10AdminTestSchema } from "./helpers/m10-admin-test-schema";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

function db() {
	const sqlite = new DatabaseSync(":memory:");
	applyM10AdminTestSchema(sqlite);
	return { sqlite, db: sqliteAsD1(sqlite) };
}

function seedTypesAndGroups(sqlite: DatabaseSync) {
	sqlite.exec(`
    INSERT INTO membership_types (id, name, slug) VALUES (1, 'Standard', 'standard');
    INSERT INTO groups (id, slug, name) VALUES (1, 'news', 'News');
  `);
}

describe("RFC-4180 CSV parser", () => {
	it("handles BOM, quotes, and embedded newlines", () => {
		const text = '\ufeffemail,name\n"a@x.com","Ada ""A""\nLovelace"';
		const rows = parseCsvRows(text);
		expect(rows[0]).toEqual(["email", "name"]);
		expect(rows[1]![0]).toBe("a@x.com");
		expect(rows[1]![1]).toBe('Ada "A"\nLovelace');
		const { records } = parseCsvRecords(text);
		expect(records[0]?.email).toBe("a@x.com");
	});
});

describe("M10 member CSV import", () => {
	it("imports 5000 rows with malformed rows, duplicates, and accurate counts", async () => {
		const { sqlite, db: d1 } = db();
		seedTypesAndGroups(sqlite);
		const header = "email,first_name,membership_type,groups";
		const lines = [header];
		for (let i = 0; i < 4990; i++) {
			lines.push(`user${i}@import.test,User${i},standard,news`);
		}
		lines.push("not-an-email,bad,,");
		lines.push('dup@import.test,Dup,standard,news');
		lines.push('dup@import.test,Dup2,standard,news');
		lines.push('existing@import.test,Exists,standard,news');
		sqlite
			.prepare(
				`INSERT INTO members (email, password_hash, first_name) VALUES (?, '$2b$12$fake', 'Old')`,
			)
			.run("existing@import.test");

		const csv = `${lines.join("\n")}\n`;
		const before = sqlite.prepare(`SELECT COUNT(*) AS c FROM members`).get() as { c: number };
		const preview = await previewMemberCsvImport(d1, csv, {}, "error");
		expect(preview.summary.error).toBeGreaterThanOrEqual(3);
		expect(preview.errorReportCsv).toContain("not-an-email");
		expect(preview.errorReportCsv).toContain("Duplicate email");

		const skipPreview = await previewMemberCsvImport(d1, csv, {}, "skip");
		expect(skipPreview.summary.skip).toBeGreaterThanOrEqual(2);

		const commit = await commitMemberCsvImport(d1, csv, {}, "skip");
		expect(commit.applied.created).toBe(4991);
		const after = sqlite.prepare(`SELECT COUNT(*) AS c FROM members`).get() as { c: number };
		expect(after.c - before.c).toBe(4991);
		sqlite.close();
	}, 60_000);

	it("dry-run writes nothing", async () => {
		const { sqlite, db: d1 } = db();
		seedTypesAndGroups(sqlite);
		const csv = "email,membership_type\na@test.local,standard\n";
		const before = sqlite.prepare(`SELECT COUNT(*) AS c FROM members`).get() as { c: number };
		await previewMemberCsvImport(d1, csv, {}, "skip");
		const after = sqlite.prepare(`SELECT COUNT(*) AS c FROM members`).get() as { c: number };
		expect(after.c).toBe(before.c);
		sqlite.close();
	});

	it("update duplicate mode updates existing member", async () => {
		const { sqlite, db: d1 } = db();
		seedTypesAndGroups(sqlite);
		sqlite.exec(`INSERT INTO members (id, email, password_hash, first_name) VALUES (1, 'a@test.local', '$2b$12$fake', 'Old');`);
		const csv = "email,first_name,membership_type\na@test.local,New,standard\n";
		const result = await commitMemberCsvImport(d1, csv, {}, "update");
		expect(result.applied.updated).toBe(1);
		const row = sqlite
			.prepare(`SELECT first_name FROM members WHERE email = 'a@test.local'`)
			.get() as { first_name: string };
		expect(row.first_name).toBe("New");
		sqlite.close();
	});
});

describe("M10 member CSV export", () => {
	it("excludes secrets and neutralises formula injection", async () => {
		const { sqlite, db: d1 } = db();
		seedTypesAndGroups(sqlite);
		sqlite.exec(`
      INSERT INTO members (id, email, password_hash, first_name) VALUES
        (1, 'a@test.local', '$2b$12$secrethashxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', '=evil');
      INSERT INTO memberships (member_id, type_id, status, joined_at) VALUES (1, 1, 'active', '2024-01-01T00:00:00Z');
    `);
		const { csv, headers } = await buildMemberExportCsv(d1, {});
		expect(headers.join(",")).not.toMatch(/password|token|hash/i);
		expect(csv).not.toContain("$2b$");
		expect(csv).not.toContain("token_hash");
		expect(csv).toContain("'=evil");
		sqlite.close();
	});
});

describe("M10 member CSV audit", () => {
	it("records import and export audit actions", async () => {
		const { sqlite, db: d1 } = db();
		seedTypesAndGroups(sqlite);
		await writeAudit(d1, {
			actorId: 1,
			action: AuditAction.MEMBER_CSV_IMPORTED,
			entityType: "member_import",
			entityId: null,
			after: { created: 1, policy: "skip" },
		});
		await writeAudit(d1, {
			actorId: 1,
			action: AuditAction.MEMBER_CSV_EXPORTED,
			entityType: "member_export",
			entityId: null,
			after: { rowCount: 0 },
		});
		const rows = sqlite
			.prepare(`SELECT action FROM audit_log ORDER BY id`)
			.all() as { action: string }[];
		expect(rows.map((r) => r.action)).toEqual([
			AuditAction.MEMBER_CSV_IMPORTED,
			AuditAction.MEMBER_CSV_EXPORTED,
		]);
		sqlite.close();
	});
});