import type { Route } from "./+types/gdpr.delete-request";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	requireMembersAreaDashboard,
	type DbSessionContext,
} from "../lib/auth.server";
import { createDataRequest } from "../lib/gdpr/data-requests.server";
import { apiRouteHeaders } from "../lib/api-route.server";

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"download_data_request_deletion",
	);
	const form = await request.formData();
	const confirm = String(form.get("confirm") ?? "");
	if (confirm !== "DELETE") {
		return jsonError("Type DELETE to confirm account deletion", 400);
	}
	const db = context.cloudflare.env.DB;
	const requestId = await createDataRequest(db, dbUser.id, "delete");
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.GDPR_DELETE_REQUESTED,
			entityType: "data_request",
			entityId: requestId,
			after: { kind: "delete" },
		},
		readAuditEnv(context.cloudflare.env),
	);
	return jsonResponse({ ok: true, requestId });
}

export const headers = apiRouteHeaders;

export default function GdprDeleteRequestRoute() {
	return null;
}