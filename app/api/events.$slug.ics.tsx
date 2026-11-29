import type { Route } from "./+types/events.$slug.ics";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError } from "../lib/api";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../lib/auth.server";
import { canViewEvent, loadEventViewerContext } from "../lib/events/access.server";
import { getEventBySlug } from "../lib/events/events.server";
import { buildEventIcs, icsResponse } from "../lib/events/ics.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) return jsonError("Not found", 404);
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const permUser = session?.permissionUser ?? null;
	if (!canViewEvent(permUser, event, ctx)) return jsonError("Not found", 404);

	const url = new URL(request.url);
	const body = buildEventIcs(event, url.origin + `/events/${event.slug}`);
	return icsResponse(body, `${event.slug}.ics`);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;