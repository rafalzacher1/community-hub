import type { Route } from "./+types/campaigns";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, type DbSessionContext } from "../lib/auth.server";
import { requireCampaignComposer } from "../lib/comms/campaign-auth.server";
import {
	createMarketingCampaignDraft,
	listMarketingCampaigns,
	previewCampaignRecipientCount,
} from "../lib/comms/campaigns.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCampaignComposer(request, context as DbSessionContext, null);
	const db = context.cloudflare.env.DB;
	const items = await listMarketingCampaigns(db);
	return jsonResponse({ items });
}

type ActionBody =
	| { action: "create"; subject: string; bodyMd: string; segmentId: number }
	| { action: "preview_count"; segmentId: number };

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);

	if (body.action === "preview_count") {
		const segmentId = Number(body.segmentId);
		await requireCampaignComposer(request, context as DbSessionContext, segmentId);
		const preview = await previewCampaignRecipientCount(db, segmentId);
		if (!preview.ok) return jsonError(preview.error, 400);
		return jsonResponse(preview.count);
	}

	if (body.action === "create") {
		const segmentId = Number(body.segmentId);
		const { dbUser } = await requireCampaignComposer(
			request,
			context as DbSessionContext,
			segmentId,
		);
		if (!body.subject?.trim()) return jsonError("Subject required", 400);
		const id = await createMarketingCampaignDraft(
			db,
			{ subject: body.subject, bodyMd: body.bodyMd ?? "", segmentId },
			dbUser.id,
		);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_CREATED,
				entityType: "campaign",
				entityId: id,
				after: { subject: body.subject, segmentId, status: "draft" },
			},
			env,
		);
		return jsonResponse({ id }, 201);
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;