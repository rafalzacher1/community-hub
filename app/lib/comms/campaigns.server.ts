import {
	campaignMarkdownToPlainText,
	renderCampaignMarkdown,
} from "./campaign-sanitize.server";
import {
	countSegmentRecipients,
	getSegment,
	listSegmentMemberIds,
	listSegmentSubscriberIds,
} from "./segments.server";

export type CampaignStatus =
	| "draft"
	| "scheduled"
	| "sending"
	| "sent"
	| "disabled"
	| "active";

export type MarketingCampaign = {
	id: number;
	subject: string;
	bodyMd: string;
	bodyHtml: string;
	segmentId: number | null;
	status: CampaignStatus;
	scheduledAt: string | null;
	sendConfirmedRecipientCount: number | null;
	sendConfirmedAt: string | null;
	createdBy: number | null;
	createdAt: string;
	updatedAt: string;
};

function rowToCampaign(row: Record<string, unknown>): MarketingCampaign {
	return {
		id: Number(row.id),
		subject: String(row.subject),
		bodyMd: String(row.body_md ?? ""),
		bodyHtml: String(row.body_html ?? ""),
		segmentId: row.segment_id != null ? Number(row.segment_id) : null,
		status: String(row.status) as CampaignStatus,
		scheduledAt: row.scheduled_at != null ? String(row.scheduled_at) : null,
		sendConfirmedRecipientCount:
			row.send_confirmed_recipient_count != null
				? Number(row.send_confirmed_recipient_count)
				: null,
		sendConfirmedAt: row.send_confirmed_at != null ? String(row.send_confirmed_at) : null,
		createdBy: row.created_by != null ? Number(row.created_by) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

export async function listMarketingCampaigns(db: D1Database): Promise<MarketingCampaign[]> {
	const res = await db
		.prepare(`SELECT * FROM campaigns WHERE category = 'marketing' ORDER BY id DESC`)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map(rowToCampaign);
}

export async function getMarketingCampaign(
	db: D1Database,
	id: number,
): Promise<MarketingCampaign | null> {
	const row = await db
		.prepare(`SELECT * FROM campaigns WHERE id = ? LIMIT 1`)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? rowToCampaign(row) : null;
}

export type UpsertCampaignInput = {
	subject: string;
	bodyMd: string;
	segmentId: number;
};

export async function createMarketingCampaignDraft(
	db: D1Database,
	input: UpsertCampaignInput,
	createdBy: number,
): Promise<number> {
	const now = new Date().toISOString();
	const html = renderCampaignMarkdown(input.bodyMd);
	const res = await db
		.prepare(
			`INSERT INTO campaigns (
        subject, body_md, body_html, category, segment_id, audience_json,
        status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, 'marketing', ?, '[]', 'draft', ?, ?, ?)`,
		)
		.bind(
			input.subject.trim(),
			input.bodyMd,
			html,
			input.segmentId,
			createdBy,
			now,
			now,
		)
		.run();
	return Number(res.meta.last_row_id);
}

export async function updateMarketingCampaignDraft(
	db: D1Database,
	id: number,
	input: UpsertCampaignInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
	const existing = await getMarketingCampaign(db, id);
	if (!existing) return { ok: false, error: "Not found" };
	if (existing.status !== "draft") {
		return { ok: false, error: "Only draft campaigns can be edited" };
	}
	const now = new Date().toISOString();
	const html = renderCampaignMarkdown(input.bodyMd);
	const res = await db
		.prepare(
			`UPDATE campaigns SET subject = ?, body_md = ?, body_html = ?, segment_id = ?, updated_at = ?
       WHERE id = ? AND status = 'draft'`,
		)
		.bind(input.subject.trim(), input.bodyMd, html, input.segmentId, now, id)
		.run();
	return (res.meta.changes ?? 0) > 0 ? { ok: true } : { ok: false, error: "Update failed" };
}

export async function previewCampaignRecipientCount(
	db: D1Database,
	segmentId: number,
): Promise<{ ok: true; count: Awaited<ReturnType<typeof countSegmentRecipients>> } | { ok: false; error: string }> {
	const seg = await getSegment(db, segmentId);
	if (!seg) return { ok: false, error: "Segment not found" };
	const count = await countSegmentRecipients(db, seg.rules);
	return { ok: true, count };
}

export async function resolveSegmentRecipientIds(
	db: D1Database,
	segmentId: number,
): Promise<{ memberIds: number[]; subscriberIds: number[]; total: number }> {
	const seg = await getSegment(db, segmentId);
	if (!seg) return { memberIds: [], subscriberIds: [], total: 0 };
	const memberIds = await listSegmentMemberIds(db, seg.rules);
	const subscriberIds = await listSegmentSubscriberIds(db, seg.rules);
	return {
		memberIds,
		subscriberIds,
		total: memberIds.length + subscriberIds.length,
	};
}

export type ConfirmSendInput = {
	campaignId: number;
	confirmedRecipientCount: number;
	scheduledAt?: string | null;
};

export async function confirmCampaignSend(
	db: D1Database,
	input: ConfirmSendInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
	const campaign = await getMarketingCampaign(db, input.campaignId);
	if (!campaign) return { ok: false, error: "Not found" };
	if (campaign.status !== "draft") {
		return { ok: false, error: "Campaign is not a draft" };
	}
	if (!campaign.segmentId) {
		return { ok: false, error: "Segment required" };
	}
	const { total } = await resolveSegmentRecipientIds(db, campaign.segmentId);
	if (total !== input.confirmedRecipientCount) {
		return { ok: false, error: "Recipient count does not match segment preview" };
	}
	const now = new Date().toISOString();
	const scheduledAt = input.scheduledAt?.trim() || null;
	const sendLater =
		scheduledAt != null && scheduledAt.length > 0 && new Date(scheduledAt).getTime() > Date.now();
	const nextStatus = sendLater ? "scheduled" : "sending";
	const res = await db
		.prepare(
			`UPDATE campaigns SET
        status = ?,
        scheduled_at = ?,
        send_confirmed_recipient_count = ?,
        send_confirmed_at = ?,
        updated_at = ?
       WHERE id = ? AND status = 'draft'`,
		)
		.bind(
			nextStatus,
			sendLater ? scheduledAt : null,
			input.confirmedRecipientCount,
			now,
			now,
			input.campaignId,
		)
		.run();
	if ((res.meta.changes ?? 0) === 0) {
		return { ok: false, error: "Could not confirm send" };
	}
	return { ok: true };
}

export type DeliveryStats = {
	queued: number;
	sent: number;
	failed: number;
	bounced: number;
	complained: number;
	skipped: number;
	total: number;
};

export async function getCampaignDeliveryStats(
	db: D1Database,
	campaignId: number,
): Promise<DeliveryStats> {
	const res = await db
		.prepare(
			`SELECT status, COUNT(*) AS c FROM deliveries WHERE campaign_id = ? GROUP BY status`,
		)
		.bind(campaignId)
		.all<{ status: string; c: number }>();
	const stats: DeliveryStats = {
		queued: 0,
		sent: 0,
		failed: 0,
		bounced: 0,
		complained: 0,
		skipped: 0,
		total: 0,
	};
	for (const row of res.results ?? []) {
		const n = Number(row.c);
		const st = String(row.status);
		stats.total += n;
		switch (st) {
			case "queued":
			case "pending":
				stats.queued += n;
				break;
			case "sent":
				stats.sent += n;
				break;
			case "failed":
				stats.failed += n;
				break;
			case "bounced":
				stats.bounced += n;
				break;
			case "complained":
				stats.complained += n;
				break;
			case "skipped":
				stats.skipped += n;
				break;
			default:
				break;
		}
	}
	return stats;
}

export type DeliveryLogRow = {
	id: number;
	memberId: number | null;
	subscriberId: number | null;
	email: string | null;
	status: string;
	sentAt: string | null;
	lastError: string | null;
};

export async function listCampaignDeliveryLog(
	db: D1Database,
	campaignId: number,
	opts?: { status?: string; limit?: number },
): Promise<DeliveryLogRow[]> {
	const limit = Math.min(Math.max(opts?.limit ?? 100, 1), 500);
	const status = opts?.status?.trim();
	let sql = `
    SELECT d.id, d.member_id, d.subscriber_id, d.status, d.sent_at, d.last_error,
      COALESCE(LOWER(m.email), LOWER(s.email)) AS email
    FROM deliveries d
    LEFT JOIN members m ON m.id = d.member_id
    LEFT JOIN subscribers s ON s.id = d.subscriber_id
    WHERE d.campaign_id = ?`;
	const binds: unknown[] = [campaignId];
	if (status) {
		sql += ` AND d.status = ?`;
		binds.push(status);
	}
	sql += ` ORDER BY d.id DESC LIMIT ?`;
	binds.push(limit);
	const res = await db.prepare(sql).bind(...binds).all<{
		id: number;
		member_id: number | null;
		subscriber_id: number | null;
		status: string;
		sent_at: string | null;
		last_error: string | null;
		email: string | null;
	}>();
	return (res.results ?? []).map((r) => ({
		id: Number(r.id),
		memberId: r.member_id != null ? Number(r.member_id) : null,
		subscriberId: r.subscriber_id != null ? Number(r.subscriber_id) : null,
		email: r.email != null ? String(r.email) : null,
		status: String(r.status),
		sentAt: r.sent_at != null ? String(r.sent_at) : null,
		lastError: r.last_error != null ? String(r.last_error) : null,
	}));
}

export function campaignPlainBody(campaign: MarketingCampaign): string {
	return campaignMarkdownToPlainText(campaign.bodyMd);
}