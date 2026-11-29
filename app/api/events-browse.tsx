import type { Route } from "./+types/events-browse";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse } from "../lib/api";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../lib/auth.server";
import {
	eventQualifiesForMemberList,
	loadEventViewerContext,
} from "../lib/events/access.server";
import { listEventsRaw } from "../lib/events/events.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const permUser = session?.permissionUser ?? null;
	const all = await listEventsRaw(db);
	const visible = all.filter((e) => eventQualifiesForMemberList(permUser, e, ctx));
	return jsonResponse(
		visible.map((e) => ({
			id: e.id,
			slug: e.slug,
			title: e.title,
			startsAt: e.startsAt,
			endsAt: e.endsAt,
			timezone: e.timezone,
			location: e.location,
			visibility: e.visibility,
			status: e.status,
		})),
	);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;