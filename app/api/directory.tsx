import type { Route } from "./+types/directory";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse } from "../lib/api";
import { allowPublicContent, buildPermissionUser, type DbSessionContext } from "../lib/auth.server";
import { getSession } from "../lib/session.server";
import { listDirectoryMembers } from "../lib/services/profile.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	const db = context.cloudflare.env.DB;
	let permUser = null;
	const session = await getSession(request, context as DbSessionContext);
	if (session?.id) {
		const member = await db
			.prepare(`SELECT id, site_role, account_status FROM members WHERE id = ?`)
			.bind(Number(session.id))
			.first<{ id: number; site_role: string; account_status: string }>();
		if (member) {
			permUser = await buildPermissionUser(db, {
				id: member.id,
				siteRole: member.site_role === "site_admin" ? "site_admin" : "member",
				status: member.account_status,
			});
		}
	}
	const publicSite = new URL(request.url).searchParams.get("public") === "1";
	const members = await listDirectoryMembers(db, permUser, publicSite);
	return jsonResponse({ members });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;