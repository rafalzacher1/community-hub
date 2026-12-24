import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
	confirmCampaignSend,
	createMarketingCampaignDraft,
	previewCampaignRecipientCount,
	resolveSegmentRecipientIds,
} from "../app/lib/comms/campaigns.server";
import {
	enqueueCampaignDeliveries,
	processCampaignDeliveryBatch,
} from "../app/lib/comms/campaign-delivery.server";
import { processResendWebhook } from "../app/lib/comms/resend-webhook.server";
import { countSegmentRecipients, createSegment } from "../app/lib/comms/segments.server";
import { isEmailSuppressed } from "../app/lib/comms/marketing-eligibility.server";
import { MARKETING_CONSENT_PURPOSE, recordMarketingConsent } from "../app/lib/consents.server";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import type { OutboundEmail } from "../app/lib/mail/types";
import { applyCommsTestSchema } from "./helpers/comms-test-schema";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

const env = { TOKEN_PEPPER: "test-pepper" };

function memDb() {
	const sqlite = new DatabaseSync(":memory:");
	applyCommsTestSchema(sqlite);
	return { sqlite, db: sqliteAsD1(sqlite) };
}

async function seedSegmentWithTwoEligible(db: D1Database, sqlite: DatabaseSync) {
	const now = new Date().toISOString();
	sqlite.exec(`
    INSERT INTO members (id, email, created_at) VALUES
      (1, 'yes@test.local', '2026-02-01T00:00:00Z'),
      (2, 'no@test.local', '2026-02-01T00:00:00Z');
    INSERT INTO memberships (member_id, type_id, status) VALUES
      (1, 1, 'active'), (2, 1, 'active');
    INSERT INTO consents (member_id, purpose, granted, at, created_at) VALUES
      (1, '${MARKETING_CONSENT_PURPOSE}', 1, '${now}', '${now}'),
      (2, '${MARKETING_CONSENT_PURPOSE}', 0, '${now}', '${now}');
  `);
	const segId = await createSegment(db, "Tier 1", { membershipTypeIds: [1] }, 1);
	return segId;
}

describe("M9 marketing delivery guards", () => {
	it("never sends to members without consent or suppressed emails", async () => {
		const { sqlite, db } = memDb();
		const sent: OutboundEmail[] = [];
		setMailTransportForTests({
			async send(_db, message) {
				sent.push(message);
				return { ok: true, logId: sent.length };
			},
		});
		const segId = await seedSegmentWithTwoEligible(db, sqlite);
		await db
			.prepare(`INSERT INTO email_suppressions (email, reason, created_at) VALUES (?, 'test', ?)`)
			.bind("blocked@test.local", new Date().toISOString())
			.run();
		sqlite.exec(
			`INSERT INTO members (id, email) VALUES (4, 'blocked@test.local');
       INSERT INTO memberships (member_id, type_id, status) VALUES (4, 1, 'active');
       INSERT INTO consents (member_id, purpose, granted, at, created_at)
         VALUES (4, '${MARKETING_CONSENT_PURPOSE}', 1, datetime('now'), datetime('now'));`,
		);

		const campaignId = await createMarketingCampaignDraft(
			db,
			{ subject: "Hi", bodyMd: "Hello", segmentId: segId },
			1,
		);
		const preview = await previewCampaignRecipientCount(db, segId);
		expect(preview.ok).toBe(true);
		if (!preview.ok) throw new Error("preview failed");
		const confirmed = await confirmCampaignSend(db, {
			campaignId,
			confirmedRecipientCount: preview.count.total,
		});
		if (!confirmed.ok) throw new Error(confirmed.error);
		await enqueueCampaignDeliveries(db, campaignId);
		await processCampaignDeliveryBatch(db, {
			env,
			baseUrl: "https://example.test",
			batchSize: 50,
		});
		expect(sent.map((m) => m.to)).toEqual(["yes@test.local"]);
		expect(sent[0]?.headers?.["List-Unsubscribe"]).toMatch(/\/email\/unsubscribe/);
		sqlite.close();
		setMailTransportForTests(null);
	});

	it("resumes batch without duplicate sends", async () => {
		const { sqlite, db } = memDb();
		let sendCalls = 0;
		setMailTransportForTests({
			async send(_db, message) {
				sendCalls += 1;
				if (message.to === "yes@test.local") {
					return { ok: true, logId: 1 };
				}
				return { ok: true, logId: 2 };
			},
		});
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO members (id, email) VALUES (1, 'a@test.local'), (2, 'b@test.local');
      INSERT INTO memberships (member_id, type_id, status) VALUES (1, 1, 'active'), (2, 1, 'active');
      INSERT INTO consents (member_id, purpose, granted, at, created_at) VALUES
        (1, '${MARKETING_CONSENT_PURPOSE}', 1, '${now}', '${now}'),
        (2, '${MARKETING_CONSENT_PURPOSE}', 1, '${now}', '${now}');
    `);
		const segId = await createSegment(db, "All", { membershipTypeIds: [1] }, 1);
		const campaignId = await createMarketingCampaignDraft(
			db,
			{ subject: "X", bodyMd: "Y", segmentId: segId },
			1,
		);
		await db
			.prepare(`UPDATE campaigns SET status = 'sending' WHERE id = ?`)
			.bind(campaignId)
			.run();
		await enqueueCampaignDeliveries(db, campaignId);
		await processCampaignDeliveryBatch(db, {
			env,
			baseUrl: "https://example.test",
			batchSize: 1,
		});
		await processCampaignDeliveryBatch(db, {
			env,
			baseUrl: "https://example.test",
			batchSize: 1,
		});
		expect(sendCalls).toBe(2);
		const sentRows = await db
			.prepare(`SELECT COUNT(*) AS c FROM deliveries WHERE status = 'sent'`)
			.first<{ c: number }>();
		expect(sentRows?.c).toBe(2);
		sqlite.close();
		setMailTransportForTests(null);
	});

	it("segment preview count equals enqueued recipients", async () => {
		const { sqlite, db } = memDb();
		const segId = await seedSegmentWithTwoEligible(db, sqlite);
		const preview = await previewCampaignRecipientCount(db, segId);
		expect(preview.ok).toBe(true);
		if (!preview.ok) return;
		const resolved = await resolveSegmentRecipientIds(db, segId);
		expect(preview.count.total).toBe(resolved.total);
		const campaignId = await createMarketingCampaignDraft(
			db,
			{ subject: "T", bodyMd: "B", segmentId: segId },
			1,
		);
		await enqueueCampaignDeliveries(db, campaignId);
		const rows = await db
			.prepare(`SELECT COUNT(*) AS c FROM deliveries WHERE campaign_id = ?`)
			.bind(campaignId)
			.first<{ c: number }>();
		expect(rows?.c).toBe(preview.count.total);
		sqlite.close();
	});

	it("confirm send rejects wrong recipient count", async () => {
		const { sqlite, db } = memDb();
		const segId = await seedSegmentWithTwoEligible(db, sqlite);
		const count = await countSegmentRecipients(db, { membershipTypeIds: [1] });
		const campaignId = await createMarketingCampaignDraft(
			db,
			{ subject: "T", bodyMd: "B", segmentId: segId },
			1,
		);
		const bad = await confirmCampaignSend(db, {
			campaignId,
			confirmedRecipientCount: count.total + 5,
		});
		expect(bad.ok).toBe(false);
		const good = await confirmCampaignSend(db, {
			campaignId,
			confirmedRecipientCount: count.total,
		});
		expect(good.ok).toBe(true);
		sqlite.close();
	});

	it("resend webhook updates delivery and suppresses complaints", async () => {
		const { sqlite, db } = memDb();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO campaigns (id, subject, body_md, body_html, category, audience_json, status, created_at, updated_at)
        VALUES (1, 'S', '', '', 'marketing', '[]', 'sending', '${now}', '${now}');
      INSERT INTO deliveries (campaign_id, member_id, status, provider_message_id, created_at)
        VALUES (1, 1, 'sent', 'msg-abc', '${now}');
    `);
		const payload = JSON.stringify({
			type: "email.complained",
			data: { email_id: "msg-abc", email: "bad@test.local" },
		});
		const r1 = await processResendWebhook(db, payload, { eventId: "evt-1", env });
		expect(r1.ok).toBe(true);
		const r2 = await processResendWebhook(db, payload, { eventId: "evt-1", env });
		expect(r2.ok).toBe(true);
		if (r2.ok) expect(r2.duplicate).toBe(true);
		const delivery = await db
			.prepare(`SELECT status FROM deliveries WHERE provider_message_id = 'msg-abc'`)
			.first<{ status: string }>();
		expect(delivery?.status).toBe("complained");
		expect(await isEmailSuppressed(db, "bad@test.local")).toBe(true);
		sqlite.close();
	});
});