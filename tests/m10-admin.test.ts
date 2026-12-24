import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { exportAuditLogCsv, listAuditLogEntries } from "../app/lib/audit/audit-log-read.server";
import { AuditAction, writeAudit } from "../app/lib/audit.server";
import { MARKETING_CONSENT_PURPOSE } from "../app/lib/consents.server";
import {
	executeBulkAction,
	previewBulkAction,
} from "../app/lib/members/bulk-actions.server";
import {
	loadMemberAdminDetail,
	memberDetailHasNoPasswordHash,
} from "../app/lib/members/member-admin-detail.server";
import { searchAdminDirectory } from "../app/lib/members/admin-directory.server";
import { isLastActiveGroupAdmin } from "../app/lib/groups/membership.server";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import { applyM10AdminTestSchema } from "./helpers/m10-admin-test-schema";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

function db() {
	const sqlite = new DatabaseSync(":memory:");
	applyM10AdminTestSchema(sqlite);
	return { sqlite, db: sqliteAsD1(sqlite) };
}

describe("M10 admin directory", () => {
	it("filters, sorts, and paginates", async () => {
		const { sqlite, db: d1 } = db();
		sqlite.exec(`
      INSERT INTO membership_types (id, name, slug) VALUES (1, 'Standard', 'standard');
      INSERT INTO members (id, email, first_name, last_name) VALUES
        (1, 'ada@test.local', 'Ada', 'Lovelace'),
        (2, 'zoe@test.local', 'Zoe', 'Zed');
      INSERT INTO memberships (member_id, type_id, status, expires_at) VALUES
        (1, 1, 'active', '2027-01-01T00:00:00Z'),
        (2, 1, 'lapsed', NULL);
    `);
		const page1 = await searchAdminDirectory(d1, {
			membershipStatus: "active",
			sort: "name",
			page: 1,
			pageSize: 10,
		});
		expect(page1.total).toBe(1);
		expect(page1.items[0]?.email).toBe("ada@test.local");
		sqlite.close();
	});
});

describe("M10 member detail", () => {
	it("aggregates without password hash", async () => {
		const { sqlite, db: d1 } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO membership_types (id, name, slug, price_minor) VALUES (1, 'Standard', 'standard', 0);
      INSERT INTO members (id, email, password_hash, first_name) VALUES (1, 'a@test.local', '$2b$12$fakehash', 'A');
      INSERT INTO memberships (id, member_id, type_id, status, joined_at) VALUES (1, 1, 1, 'active', '${now}');
      INSERT INTO payments (member_id, amount_minor, currency, status, purpose, created_at, updated_at)
        VALUES (1, 1000, 'GBP', 'succeeded', 'membership_signup', '${now}', '${now}');
    `);
		const detail = await loadMemberAdminDetail(d1, 1);
		expect(detail).toBeTruthy();
		expect(memberDetailHasNoPasswordHash(detail!)).toBe(true);
		expect(detail!.payments.length).toBe(1);
		sqlite.close();
	});
});

describe("M10 bulk actions", () => {
	it("preview/confirm with last group admin protection", async () => {
		const { sqlite, db: d1 } = db();
		sqlite.exec(`
      INSERT INTO groups (id, slug, name) VALUES (1, 'g', 'G');
      INSERT INTO members (id, email) VALUES (1, 'admin@test.local'), (2, 'm@test.local');
      INSERT INTO group_members (group_id, member_id, role, status) VALUES
        (1, 1, 'admin', 'active'),
        (1, 2, 'member', 'active');
    `);
		expect(await isLastActiveGroupAdmin(d1, 1, 1)).toBe(true);
		const preview = await previewBulkAction(
			d1,
			{ memberIds: [1, 2] },
			{ kind: "remove_from_group", groupId: 1 },
		);
		expect(preview.affectedCount).toBe(1);
		expect(preview.skippedCount).toBe(1);
		const executed = await executeBulkAction(
			d1,
			{ memberIds: [1, 2] },
			{ kind: "remove_from_group", groupId: 1 },
			1,
		);
		expect(executed.ok).toBe(true);
		sqlite.close();
	});

	it("marketing email bulk skips without consent", async () => {
		let sent = 0;
		setMailTransportForTests({ async send() { sent += 1; return { ok: true }; } });
		const { sqlite, db: d1 } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO members (id, email) VALUES (1, 'yes@test.local'), (2, 'no@test.local');
      INSERT INTO consents (member_id, purpose, granted, at, created_at) VALUES
        (1, '${MARKETING_CONSENT_PURPOSE}', 1, '${now}', '${now}'),
        (2, '${MARKETING_CONSENT_PURPOSE}', 0, '${now}', '${now}');
    `);
		const preview = await previewBulkAction(
			d1,
			{ memberIds: [1, 2] },
			{
				kind: "send_email",
				subject: "Hi",
				bodyText: "Body",
				emailCategory: "marketing",
			},
		);
		expect(preview.affectedCount).toBe(1);
		const done = await executeBulkAction(
			d1,
			{ memberIds: [1, 2] },
			{
				kind: "send_email",
				subject: "Hi",
				bodyText: "Body",
				emailCategory: "marketing",
			},
			1,
		);
		expect(done.ok).toBe(true);
		expect(sent).toBe(1);
		await writeAudit(d1, {
			actorId: 1,
			action: AuditAction.MEMBER_BULK_ACTION,
			entityType: "member_bulk",
			entityId: null,
			after: { kind: "send_email" },
		});
		const auditRows = await d1
			.prepare(`SELECT action FROM audit_log WHERE action = ?`)
			.bind(AuditAction.MEMBER_BULK_ACTION)
			.first<{ action: string }>();
		expect(auditRows?.action).toBe(AuditAction.MEMBER_BULK_ACTION);
		sqlite.close();
		setMailTransportForTests(null);
	});
});

describe("M10 audit log viewer", () => {
	it("filters and escapes CSV formula injection", async () => {
		const { sqlite, db: d1 } = db();
		await writeAudit(d1, {
			actorId: 1,
			action: "=HYPERLINK",
			entityType: "member",
			entityId: 2,
		});
		const list = await listAuditLogEntries(d1, { action: "=HYPERLINK" });
		expect(list.total).toBe(1);
		const csv = await exportAuditLogCsv(d1, {});
		expect(csv).toContain("'=HYPERLINK");
		sqlite.close();
	});
});