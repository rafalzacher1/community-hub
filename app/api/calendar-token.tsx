import type { Route } from "./+types/calendar-token";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireMembersAreaDashboard, type DbSessionContext } from "../lib/auth.server";
import {
	getCalendarTokenForMember,
	regenerateCalendarToken,
} from "../lib/events/calendar-tokens.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const row = await getCalendarTokenForMember(db, dbUser.id);
	const url = new URL(request.url);
	const feedPath = `/api/calendar/${row.token}/ics`;
	const feedUrl = `${url.origin}${feedPath}`;
	return jsonResponse({ feedUrl, createdAt: row.createdAt });
}

type Body = { action: "regenerate" };

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare?.env);

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	if (body.action !== "regenerate") return jsonError("Unknown action", 400);

	const row = await regenerateCalendarToken(db, dbUser.id);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.MEMBER_CALENDAR_TOKEN_REGENERATED,
			entityType: "member",
			entityId: dbUser.id,
			after: { tokenCreatedAt: row.createdAt },
		},
		env,
	);

	const url = new URL(request.url);
	const feedUrl = `${url.origin}/api/calendar/${row.token}/ics`;
	return jsonResponse({ feedUrl, createdAt: row.createdAt });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;