import type { Route } from "./+types/consents";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { assertCsrf, requireMembersAreaDashboard, type DbSessionContext } from "../lib/auth.server";
import {
	getLatestMarketingConsent,
	getMemberConsents,
	recordMarketingConsent,
} from "../lib/consents.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	const db = context.cloudflare.env.DB;
	const consents = await getMemberConsents(db, dbUser.id);
	const marketing = await getLatestMarketingConsent(db, dbUser.id);
	return jsonResponse({ consents, marketing });
}

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	let body: { marketing?: boolean };
	try {
		body = (await request.json()) as { marketing?: boolean };
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	if (typeof body.marketing !== "boolean") {
		return jsonError("marketing boolean required", 400);
	}
	await recordMarketingConsent(
		context.cloudflare.env.DB,
		dbUser.id,
		body.marketing,
		"profile_self_service",
	);
	return jsonResponse({ ok: true });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;