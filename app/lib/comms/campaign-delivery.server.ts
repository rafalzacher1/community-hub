import { sendMail } from "../mail/send.server";
import type { OutboundEmail } from "../mail/types";
import { issueMarketingUnsubscribeLink } from "./unsubscribe.server";
import {
	getMarketingCampaign,
	resolveSegmentRecipientIds,
	type MarketingCampaign,
} from "./campaigns.server";
import {
	memberEligibleForMarketingSend,
	subscriberEligibleForMarketingSend,
} from "./marketing-eligibility.server";

const BATCH_SIZE = 25;

export async function enqueueCampaignDeliveries(
	db: D1Database,
	campaignId: number,
): Promise<{ enqueued: number }> {
	const campaign = await getMarketingCampaign(db, campaignId);
	if (!campaign?.segmentId) return { enqueued: 0 };
	const { memberIds, subscriberIds } = await resolveSegmentRecipientIds(
		db,
		campaign.segmentId,
	);
	const now = new Date().toISOString();
	let enqueued = 0;
	for (const memberId of memberIds) {
		const res = await db
			.prepare(
				`INSERT INTO deliveries (campaign_id, member_id, status, created_at)
         SELECT ?, ?, 'queued', ?
         WHERE NOT EXISTS (
           SELECT 1 FROM deliveries WHERE campaign_id = ? AND member_id = ?
         )`,
			)
			.bind(campaignId, memberId, now, campaignId, memberId)
			.run();
		enqueued += res.meta.changes ?? 0;
	}
	for (const subscriberId of subscriberIds) {
		const res = await db
			.prepare(
				`INSERT INTO deliveries (campaign_id, subscriber_id, status, created_at)
         SELECT ?, ?, 'queued', ?
         WHERE NOT EXISTS (
           SELECT 1 FROM deliveries WHERE campaign_id = ? AND subscriber_id = ?
         )`,
			)
			.bind(campaignId, subscriberId, now, campaignId, subscriberId)
			.run();
		enqueued += res.meta.changes ?? 0;
	}
	return { enqueued };
}

type DeliveryRow = {
	id: number;
	member_id: number | null;
	subscriber_id: number | null;
};

async function loadRecipientEmail(
	db: D1Database,
	row: DeliveryRow,
): Promise<{ email: string; memberId: number | null; subscriberId: number | null } | null> {
	if (row.member_id != null) {
		const m = await db
			.prepare(`SELECT email FROM members WHERE id = ? LIMIT 1`)
			.bind(row.member_id)
			.first<{ email: string }>();
		if (!m) return null;
		return { email: String(m.email), memberId: row.member_id, subscriberId: null };
	}
	if (row.subscriber_id != null) {
		const s = await db
			.prepare(`SELECT email FROM subscribers WHERE id = ? LIMIT 1`)
			.bind(row.subscriber_id)
			.first<{ email: string }>();
		if (!s) return null;
		return { email: String(s.email), memberId: null, subscriberId: row.subscriber_id };
	}
	return null;
}

async function markDeliverySkipped(
	db: D1Database,
	deliveryId: number,
	reason: string,
): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE deliveries SET status = 'skipped', last_error = ?, sent_at = ?
       WHERE id = ? AND status IN ('queued', 'pending')`,
		)
		.bind(reason, now, deliveryId)
		.run();
}

async function processOneDelivery(
	db: D1Database,
	campaign: MarketingCampaign,
	deliveryId: number,
	env: unknown,
	baseUrl: string,
): Promise<"sent" | "skipped" | "failed" | "noop"> {
	const claim = await db
		.prepare(
			`UPDATE deliveries SET status = 'sending'
       WHERE id = ? AND status IN ('queued', 'pending')`,
		)
		.bind(deliveryId)
		.run();
	if ((claim.meta.changes ?? 0) === 0) return "noop";

	const row = await db
		.prepare(`SELECT id, member_id, subscriber_id FROM deliveries WHERE id = ?`)
		.bind(deliveryId)
		.first<DeliveryRow>();
	if (!row) return "noop";

	const recipient = await loadRecipientEmail(db, row);
	if (!recipient) {
		await markDeliverySkipped(db, deliveryId, "recipient_missing");
		return "skipped";
	}

	if (recipient.memberId != null) {
		const ok = await memberEligibleForMarketingSend(
			db,
			recipient.memberId,
			recipient.email,
		);
		if (!ok) {
			await markDeliverySkipped(db, deliveryId, "consent_or_suppressed");
			return "skipped";
		}
	} else if (recipient.subscriberId != null) {
		const ok = await subscriberEligibleForMarketingSend(db, recipient.subscriberId);
		if (!ok) {
			await markDeliverySkipped(db, deliveryId, "unsubscribed_or_suppressed");
			return "skipped";
		}
	}

	const fakeRequest = new Request(baseUrl);
	const unsubUrl = await issueMarketingUnsubscribeLink(
		db,
		{
			email: recipient.email,
			memberId: recipient.memberId,
			subscriberId: recipient.subscriberId,
		},
		env,
		fakeRequest,
	);

	const text =
		campaign.bodyMd.replace(/\s+$/, "") +
		`\n\n---\nUnsubscribe: ${unsubUrl}`;
	const html =
		campaign.bodyHtml +
		`<p style="margin-top:2em;font-size:12px;color:#666;">` +
		`<a href="${unsubUrl}">Unsubscribe</a> from marketing emails.</p>`;

	const headers: Record<string, string> = {
		"List-Unsubscribe": `<${unsubUrl}>`,
		"List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
	};

	const message: OutboundEmail = {
		to: recipient.email,
		subject: campaign.subject,
		text,
		html,
		category: "marketing",
		headers,
	};

	const result = await sendMail(db, message);
	const now = new Date().toISOString();
	if (!result.ok) {
		await db
			.prepare(
				`UPDATE deliveries SET status = 'failed', last_error = ?, sent_at = ?
         WHERE id = ? AND status = 'sending'`,
			)
			.bind(result.error, now, deliveryId)
			.run();
		return "failed";
	}
	const providerId =
		result.logId != null ? `dev-log-${result.logId}` : `dev-${deliveryId}-${Date.now()}`;
	await db
		.prepare(
			`UPDATE deliveries SET status = 'sent', sent_at = ?, provider_message_id = ?, last_error = NULL
       WHERE id = ? AND status = 'sending'`,
		)
		.bind(now, providerId, deliveryId)
		.run();
	return "sent";
}

async function activateDueCampaigns(db: D1Database): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE campaigns SET status = 'sending', updated_at = ?
       WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ?`,
		)
		.bind(now, now)
		.run();
}

async function markCampaignSentIfComplete(db: D1Database, campaignId: number): Promise<void> {
	const pending = await db
		.prepare(
			`SELECT COUNT(*) AS c FROM deliveries
       WHERE campaign_id = ? AND status IN ('queued', 'pending', 'sending')`,
		)
		.bind(campaignId)
		.first<{ c: number }>();
	if (Number(pending?.c ?? 0) > 0) return;
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE campaigns SET status = 'sent', updated_at = ?
       WHERE id = ? AND status = 'sending'`,
		)
		.bind(now, campaignId)
		.run();
}

export async function processCampaignDeliveryBatch(
	db: D1Database,
	opts: { env: unknown; baseUrl: string; batchSize?: number },
): Promise<{ processed: number }> {
	await activateDueCampaigns(db);
	const limit = opts.batchSize ?? BATCH_SIZE;
	const campaigns = await db
		.prepare(`SELECT id FROM campaigns WHERE status = 'sending' ORDER BY id ASC`)
		.all<{ id: number }>();
	let processed = 0;
	for (const c of campaigns.results ?? []) {
		const campaignId = Number(c.id);
		await enqueueCampaignDeliveries(db, campaignId);
		const campaign = await getMarketingCampaign(db, campaignId);
		if (!campaign) continue;
		const rows = await db
			.prepare(
				`SELECT id FROM deliveries
         WHERE campaign_id = ? AND status IN ('queued', 'pending')
         ORDER BY id ASC LIMIT ?`,
			)
			.bind(campaignId, limit)
			.all<{ id: number }>();
		for (const d of rows.results ?? []) {
			const outcome = await processOneDelivery(
				db,
				campaign,
				Number(d.id),
				opts.env,
				opts.baseUrl,
			);
			if (outcome !== "noop") processed += 1;
		}
		await markCampaignSentIfComplete(db, campaignId);
	}
	return { processed };
}

export async function runCampaignDeliveryCron(
	db: D1Database,
	opts: { env: unknown; baseUrl: string },
): Promise<void> {
	await processCampaignDeliveryBatch(db, opts);
}

/** Test send: single preview to admin inbox (never bulk). */
export async function sendCampaignTestToAdmin(
	db: D1Database,
	campaignId: number,
	adminEmail: string,
	env: unknown,
	request: Request,
): Promise<{ ok: true } | { ok: false; error: string }> {
	const campaign = await getMarketingCampaign(db, campaignId);
	if (!campaign) return { ok: false, error: "Not found" };
	const unsubUrl = await issueMarketingUnsubscribeLink(
		db,
		{ email: adminEmail, memberId: null, subscriberId: null },
		env,
		request,
	);
	const text =
		`[TEST SEND — not delivered to your segment]\n\n` +
		campaign.bodyMd +
		`\n\nSample unsubscribe link: ${unsubUrl}`;
	const html =
		`<p><strong>Test send</strong> — not delivered to your segment.</p>` +
		campaign.bodyHtml +
		`<p><a href="${unsubUrl}">Sample unsubscribe link</a></p>`;
	const result = await sendMail(db, {
		to: adminEmail,
		subject: `[Test] ${campaign.subject}`,
		text,
		html,
		category: "marketing_test",
		headers: {
			"List-Unsubscribe": `<${unsubUrl}>`,
			"List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
		},
	});
	return result.ok ? { ok: true } : { ok: false, error: result.error };
}