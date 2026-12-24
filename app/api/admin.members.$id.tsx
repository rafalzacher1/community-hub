import type { Route } from "./+types/admin.members.$id";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { loadMemberAdminDetail } from "../lib/members/member-admin-detail.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	await requireCanSession(request, context as DbSessionContext, "view_admin_directory");
	const id = Number(params.id);
	if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
	const detail = await loadMemberAdminDetail(context.cloudflare.env.DB, id);
	if (!detail) return jsonError("Not found", 404);
	return jsonResponse({ detail });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;