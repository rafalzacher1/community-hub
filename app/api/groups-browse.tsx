import type { Route } from "./+types/groups-browse";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse } from "../lib/api";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../lib/auth.server";
import { canDiscoverGroup, loadGroupAccessContext } from "../lib/groups/access.server";
import { listAllGroupsForAdmin } from "../lib/groups/groups.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const memberId = session?.dbUser.id ?? null;
	const accessCtx = await loadGroupAccessContext(db, memberId);
	const permUser = session?.permissionUser ?? null;

	const all = await listAllGroupsForAdmin(db);
	const visible = all.filter(
		(g) => !g.archivedAt && canDiscoverGroup(permUser, g, accessCtx),
	);

	return jsonResponse(
		visible.map((g) => ({
			id: g.id,
			name: g.name,
			slug: g.slug,
			kind: g.kind,
			description: g.description,
			visibility: g.visibility,
			joinPolicy: g.joinPolicy,
		})),
	);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;