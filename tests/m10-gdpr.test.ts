import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, beforeEach } from "vitest";

import { sqliteAsD1 } from "./helpers/sqlite-d1";
import {
	assertGdprRegistryCoversAllTables,
	listUserTableNamesFromSqlite,
} from "../app/lib/gdpr/gdpr-table-registry";
import { deleteOrAnonymiseMember } from "../app/lib/gdpr/delete-member.server";
import {
	buildMemberDataExport,
	exportContainsForbiddenSecrets,
	memberExportToCsv,
	memberExportToJson,
} from "../app/lib/gdpr/member-data-export.server";
import {
	getRetentionSettings,
	listRetentionCandidates,
	runRetentionPurgeCron,
	upsertRetentionSettings,
} from "../app/lib/gdpr/retention.server";
import { getPublishedCmsPageBySlug } from "../app/lib/cms/public-pages.server";
import { loadPublicNavigation } from "../app/lib/cms/public-pages.server";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function applyBundledSchema(sqlite: DatabaseSync): void {
	const schemaPath = join(REPO_ROOT, "schema.sql");
	const sql = readFileSync(schemaPath, "utf8");
	sqlite.exec(sql);
}

describe("M10 GDPR, retention, CMS", () => {
	let sqlite: DatabaseSync;
	let db: D1Database;

	beforeEach(() => {
		sqlite = new DatabaseSync(":memory:");
		applyBundledSchema(sqlite);
		db = sqliteAsD1(sqlite);
	});

	it("GDPR registry covers every table after full schema", () => {
		const names = listUserTableNamesFromSqlite(sqlite);
		expect(() => assertGdprRegistryCoversAllTables(names)).not.toThrow();
	});

	it("member export JSON/CSV omit secrets but include core sections", async () => {
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO members (email, password_hash, first_name, last_name, site_role, account_status, created_at, updated_at)
         VALUES ('member@example.com', '$2b$10$fakehash', 'Ada', 'Lovelace', 'member', 'active', ?, ?)`,
			)
			.run(now, now);
		const memberId = Number((sqlite.prepare(`SELECT id FROM members`).get() as { id: number }).id);
		sqlite
			.prepare(
				`INSERT INTO membership_types (name, slug, description, period_months) VALUES ('Standard', 'standard', '', 12)`,
			)
			.run();
		const typeId = Number(
			(sqlite.prepare(`SELECT id FROM membership_types LIMIT 1`).get() as { id: number }).id,
		);
		sqlite
			.prepare(
				`INSERT INTO memberships (member_id, type_id, status, created_at, updated_at)
         VALUES (?, ?, 'active', ?, ?)`,
			)
			.run(memberId, typeId, now, now);
		sqlite
			.prepare(`INSERT INTO consents (member_id, purpose, granted, source, at) VALUES (?, 'marketing', 1, 'test', ?)`)
			.run(memberId, now);

		const data = await buildMemberDataExport(db, memberId);
		expect(data).not.toBeNull();
		if (!data) return;
		expect(exportContainsForbiddenSecrets(data)).toBe(false);
		const json = memberExportToJson(data);
		expect(json).toContain("Ada");
		expect(json).not.toMatch(/password_hash|"password"/i);
		expect(json).not.toContain("$2b$");
		const csv = memberExportToCsv(data);
		expect(csv).toContain("profile");
		expect(csv).toContain("consent");
	});

	it("deleteOrAnonymiseMember removes PII across member-linked tables", async () => {
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO members (email, password_hash, first_name, site_role, account_status, created_at, updated_at)
         VALUES ('gone@example.com', 'hash', 'Gone', 'member', 'active', ?, ?)`,
			)
			.run(now, now);
		const memberId = Number((sqlite.prepare(`SELECT id FROM members`).get() as { id: number }).id);
		sqlite
			.prepare(
				`INSERT INTO auth_tokens (member_id, token_hash, kind, expires_at, created_at)
         VALUES (?, 'tok', 'email_verify', ?, ?)`,
			)
			.run(memberId, now, now);

		const res = await deleteOrAnonymiseMember(db, memberId);
		expect(res.ok).toBe(true);
		const member = sqlite.prepare(`SELECT email, password_hash, deleted_at FROM members WHERE id = ?`).get(memberId) as {
			email: string;
			password_hash: string;
			deleted_at: string | null;
		};
		expect(member.email).toContain("@anonymised.local");
		expect(member.password_hash).toBe("");
		expect(member.deleted_at).not.toBeNull();
		const tokens = sqlite
			.prepare(`SELECT COUNT(*) AS c FROM auth_tokens WHERE member_id = ?`)
			.get(memberId) as { c: number };
		expect(tokens.c).toBe(0);
	});

	it("retention dry-run lists candidates without deleting", async () => {
		const old = "2018-01-01T00:00:00Z";
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO members (email, password_hash, site_role, account_status, created_at, updated_at)
         VALUES ('lapsed@example.com', 'h', 'member', 'active', ?, ?)`,
			)
			.run(now, now);
		const memberId = Number((sqlite.prepare(`SELECT id FROM members`).get() as { id: number }).id);
		sqlite
			.prepare(
				`INSERT INTO membership_types (name, slug, description, period_months) VALUES ('Standard', 'standard', '', 12)`,
			)
			.run();
		const typeId = Number(
			(sqlite.prepare(`SELECT id FROM membership_types LIMIT 1`).get() as { id: number }).id,
		);
		sqlite
			.prepare(
				`INSERT INTO memberships (member_id, type_id, status, updated_at, created_at)
         VALUES (?, ?, 'lapsed', ?, ?)`,
			)
			.run(memberId, typeId, old, now);

		await upsertRetentionSettings(db, { enabled: true, lapsedYears: 5 });
		const settings = await getRetentionSettings(db);
		const candidates = await listRetentionCandidates(db, settings);
		expect(candidates.some((c) => c.email === "lapsed@example.com")).toBe(true);
		const purgeDry = await runRetentionPurgeCron(db, { dryRun: true });
		expect(purgeDry.purged).toBe(0);
		const still = sqlite.prepare(`SELECT email FROM members WHERE id = ?`).get(memberId) as {
			email: string;
		};
		expect(still.email).toBe("lapsed@example.com");
	});

	it("published CMS page serves sanitised HTML; draft returns null; nav loads in header data", async () => {
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO pages (slug, title, content, status, visibility, created_at, updated_at)
         VALUES ('draft-page', 'Draft', 'draft', 'draft', 'public', ?, ?)`,
			)
			.run(now, now);
		sqlite
			.prepare(
				`INSERT INTO pages (slug, title, content, status, visibility, published_at, created_at, updated_at)
         VALUES ('live-page', 'Live', '**Hello**', 'published', 'public', ?, ?, ?)`,
			)
			.run(now, now, now);

		expect(await getPublishedCmsPageBySlug(db, "draft-page")).toBeNull();
		const live = await getPublishedCmsPageBySlug(db, "live-page");
		expect(live?.title).toBe("Live");
		expect(live?.bodyHtml).toContain("Hello");

		sqlite
			.prepare(`INSERT INTO navigation (selected_links, created_at, updated_at) VALUES (?, ?, ?)`)
			.run(
				JSON.stringify([{ label: "Policies", href: "/p/live-page" }]),
				now,
				now,
			);
		const nav = await loadPublicNavigation(db);
		expect(nav).toEqual([{ label: "Policies", href: "/p/live-page" }]);
	});
});