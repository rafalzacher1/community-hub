import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { permissionUser } from "../app/lib/permissions";
import {
	announcementMatchesViewer,
	createAnnouncement,
	listActiveAnnouncements,
} from "../app/lib/comms/announcements.server";
import { confirmNewsletterToken, startNewsletterSignup } from "../app/lib/comms/newsletter.server";
import { countSegmentRecipients } from "../app/lib/comms/segments.server";
import { processMarketingUnsubscribe } from "../app/lib/comms/unsubscribe.server";
import { recordMarketingConsent, MARKETING_CONSENT_PURPOSE } from "../app/lib/consents.server";
import { issuePreferenceToken } from "../app/lib/comms/preference-tokens.server";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import { applyCommsTestSchema } from "./helpers/comms-test-schema";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

const env = {};
const fakeRequest = new Request("https://example.test/");

function memDb() {
	const sqlite = new DatabaseSync(":memory:");
	applyCommsTestSchema(sqlite);
	return { sqlite, db: sqliteAsD1(sqlite) };
}

describe("M9 one-click unsubscribe", () => {
	it("opts out member marketing consent without login", async () => {
		const { sqlite, db } = memDb();
		sqlite.exec(`INSERT INTO members (id, email) VALUES (1, 'a@test.local')`);
		await recordMarketingConsent(db, 1, true, "signup");
		const { raw } = await issuePreferenceToken(
			db,
			{
				kind: "marketing_unsubscribe",
				email: "a@test.local",
				memberId: 1,
				ttlSeconds: 3600,
			},
			env,
		);
		const result = await processMarketingUnsubscribe(db, raw, env);
		expect(result.ok).toBe(true);
		if (result.ok) expect(result.kind).toBe("member");
		const row = await db
			.prepare(
				`SELECT granted FROM consents WHERE member_id = ? AND purpose = ? ORDER BY at DESC LIMIT 1`,
			)
			.bind(1, MARKETING_CONSENT_PURPOSE)
			.first<{ granted: number }>();
		expect(row?.granted).toBe(0);
		sqlite.close();
	});
});

describe("M9 newsletter double opt-in", () => {
	it("confirms only after token click", async () => {
		let mailBody = "";
		setMailTransportForTests({
			async send(_db, message) {
				mailBody = message.text;
				return { ok: true };
			},
		});
		const { sqlite, db } = memDb();
		sqlite.exec(
			`INSERT INTO email_templates (key, subject, body_md) VALUES ('newsletter_confirm', 'Confirm', 'Link: {{confirm_url}}')`,
		);
		const start = await startNewsletterSignup(db, "news@test.local", fakeRequest, env);
		expect(start.ok).toBe(true);
		const pending = await db
			.prepare(`SELECT confirmed_at FROM subscribers WHERE email = ?`)
			.bind("news@test.local")
			.first<{ confirmed_at: string | null }>();
		expect(pending?.confirmed_at).toBeNull();

		const tokenMatch = mailBody.match(/token=([^&\s]+)/);
		expect(tokenMatch).toBeTruthy();
		const raw = decodeURIComponent(tokenMatch![1]!);
		const confirmed = await confirmNewsletterToken(db, raw, env);
		expect(confirmed.ok).toBe(true);
		const after = await db
			.prepare(`SELECT confirmed_at FROM subscribers WHERE email = ?`)
			.bind("news@test.local")
			.first<{ confirmed_at: string | null }>();
		expect(after?.confirmed_at).toBeTruthy();
		sqlite.close();
		setMailTransportForTests(null);
	});
});

describe("M9 announcement audience", () => {
	it("shows public only on public scope; tier on dashboard", async () => {
		const { sqlite, db } = memDb();
		const now = new Date().toISOString();
		await createAnnouncement(
			db,
			{
				title: "Public",
				bodyMd: "Hi",
				audience: { type: "public" },
				publishedAt: now,
			},
			1,
		);
		await createAnnouncement(
			db,
			{
				title: "Tier 2",
				bodyMd: "Members",
				audience: { type: "membership_tier", membershipTypeId: 2 },
				publishedAt: now,
			},
			1,
		);
		const guestViewer = {
			permissionUser: null,
			membershipTypeId: null,
			memberGroupIds: [],
			membershipActive: false,
		};
		const publicList = await listActiveAnnouncements(db, guestViewer, "public");
		expect(publicList.map((a) => a.title)).toEqual(["Public"]);

		const member = permissionUser({
			id: 9,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
		});
		const viewer = {
			permissionUser: member,
			membershipTypeId: 2,
			memberGroupIds: [],
			membershipActive: true,
		};
		expect(
			announcementMatchesViewer(
				{ type: "membership_tier", membershipTypeId: 2 },
				viewer,
				"dashboard",
			),
		).toBe(true);
		const dash = await listActiveAnnouncements(db, viewer, "dashboard");
		expect(dash.some((a) => a.title === "Tier 2")).toBe(true);
		sqlite.close();
	});
});

describe("M9 segment preview count", () => {
	it("excludes members without consent and unsubscribed subscribers", async () => {
		const sqlite = new DatabaseSync(":memory:");
		applyCommsTestSchema(sqlite);
		const db = sqliteAsD1(sqlite);
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO members (id, email, created_at) VALUES
        (1, 'yes@test.local', '2026-02-01T00:00:00Z'),
        (2, 'no@test.local', '2026-02-01T00:00:00Z');
      INSERT INTO memberships (member_id, type_id, status) VALUES (1, 1, 'active'), (2, 1, 'active');
      INSERT INTO consents (member_id, purpose, granted, at, created_at) VALUES
        (1, '${MARKETING_CONSENT_PURPOSE}', 1, '${now}', '${now}'),
        (2, '${MARKETING_CONSENT_PURPOSE}', 0, '${now}', '${now}');
      INSERT INTO subscribers (id, email, confirmed_at, unsubscribed_at, created_at, updated_at) VALUES
        (1, 'sub@test.local', '${now}', NULL, '${now}', '${now}'),
        (2, 'gone@test.local', '${now}', '${now}', '${now}', '${now}');
    `);
		const base = await countSegmentRecipients(db, { membershipTypeIds: [1] });
		expect(base.members).toBe(1);
		expect(base.total).toBe(1);
		const withSubs = await countSegmentRecipients(db, {
			membershipTypeIds: [1],
			includeNewsletterSubscribers: true,
		});
		expect(withSubs.subscribers).toBe(1);
		expect(withSubs.total).toBe(2);
		sqlite.close();
	});
});