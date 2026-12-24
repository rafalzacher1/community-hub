import type { Route } from "./+types/campaigns.$id";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, type DbSessionContext } from "../lib/auth.server";
import { renderCampaignMarkdown } from "../lib/comms/campaign-sanitize.server";
import { requireCampaignComposer } from "../lib/comms/campaign-auth.server";
import {
	confirmCampaignSend,
	getCampaignDeliveryStats,
	getMarketingCampaign,
	listCampaignDeliveryLog,
	previewCampaignRecipientCount,
	updateMarketingCampaignDraft,
} from "../lib/comms/campaigns.server";
import {
	enqueueCampaignDeliveries,
	sendCampaignTestToAdmin,
} from "../lib/comms/campaign-delivery.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const id = Number(params.id);
	if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
	const db = context.cloudflare.env.DB;
	const campaign = await getMarketingCampaign(db, id);
	if (!campaign) return jsonError("Not found", 404);
	await requireCampaignComposer(request, context as DbSessionContext, campaign.segmentId);
	const url = new URL(request.url);
	if (url.searchParams.get("deliveries") === "1") {
		const status = url.searchParams.get("status") ?? undefined;
		const log = await listCampaignDeliveryLog(db, id, { status, limit: 200 });
		const stats = await getCampaignDeliveryStats(db, id);
		return jsonResponse({ log, stats });
	}
	const stats = await getCampaignDeliveryStats(db, id);
	return jsonResponse({ campaign, stats, previewHtml: renderCampaignMarkdown(campaign.bodyMd) });
}

type ActionBody =
	| { action: "update"; subject: string; bodyMd: string; segmentId: number }
	| { action: "preview_count"; segmentId: number }
	| { action: "test_send" }
	| { action: "confirm_send"; confirmedRecipientCount: number; scheduledAt?: string | null };

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const id = Number(params.id);
	if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	const campaign = await getMarketingCampaign(db, id);
	if (!campaign) return jsonError("Not found", 404);

	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "preview_count") {
		const segmentId = Number(body.segmentId);
		await requireCampaignComposer(request, context as DbSessionContext, segmentId);
		const preview = await previewCampaignRecipientCount(db, segmentId);
		if (!preview.ok) return jsonError(preview.error, 400);
		return jsonResponse(preview.count);
	}

	const { dbUser } = await requireCampaignComposer(
		request,
		context as DbSessionContext,
		campaign.segmentId,
	);

	if (body.action === "update") {
		const segmentId = Number(body.segmentId);
		await requireCampaignComposer(request, context as DbSessionContext, segmentId);
		const result = await updateMarketingCampaignDraft(db, id, {
			subject: body.subject,
			bodyMd: body.bodyMd ?? "",
			segmentId,
		});
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_UPDATED,
				entityType: "campaign",
				entityId: id,
				after: { subject: body.subject, segmentId },
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "test_send") {
		const sent = await sendCampaignTestToAdmin(
			db,
			id,
			dbUser.email,
			context.cloudflare.env,
			request,
		);
		if (!sent.ok) return jsonError(sent.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_TEST_SENT,
				entityType: "campaign",
				entityId: id,
				after: { to: dbUser.email },
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "confirm_send") {
		const count = Number(body.confirmedRecipientCount);
		if (!Number.isInteger(count) || count < 0) {
			return jsonError("confirmedRecipientCount required", 400);
		}
		if (!campaign.segmentId) return jsonError("Segment required", 400);
		const preview = await previewCampaignRecipientCount(db, campaign.segmentId);
		if (!preview.ok) return jsonError(preview.error, 400);
		if (preview.count.total !== count) {
			return jsonError(
				`Recipient count mismatch: segment has ${preview.count.total}, confirmation was ${count}`,
				400,
			);
		}
		const confirmed = await confirmCampaignSend(db, {
			campaignId: id,
			confirmedRecipientCount: count,
			scheduledAt: body.scheduledAt ?? null,
		});
		if (!confirmed.ok) return jsonError(confirmed.error, 400);
		const updated = await getMarketingCampaign(db, id);
		if (updated?.status === "sending") {
			await enqueueCampaignDeliveries(db, id);
		}
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_SEND_CONFIRMED,
				entityType: "campaign",
				entityId: id,
				after: {
					confirmedRecipientCount: count,
					scheduledAt: body.scheduledAt ?? null,
					status: updated?.status,
				},
			},
			env,
		);
		return jsonResponse({ ok: true, status: updated?.status });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;