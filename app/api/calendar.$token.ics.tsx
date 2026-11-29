import type { Route } from "./+types/calendar.$token.ics";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError } from "../lib/api";
import { allowPublicContent } from "../lib/auth.server";
import {
	buildPersonalFeedIcs,
	listPersonalFeedEvents,
} from "../lib/events/calendar-feed.server";
import { getMemberIdByCalendarToken } from "../lib/events/calendar-tokens.server";
import { icsResponse } from "../lib/events/ics.server";

export async function loader({ context, params }: Route.LoaderArgs) {
	allowPublicContent();
	const token = String(params.token ?? "").trim();
	if (!token) return jsonError("Not found", 404);

	const db = context.cloudflare.env.DB;
	const memberId = await getMemberIdByCalendarToken(db, token);
	if (memberId == null) return jsonError("Not found", 404);

	const events = await listPersonalFeedEvents(db, memberId);
	const body = buildPersonalFeedIcs(events);
	return icsResponse(body, "my-events.ics");
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;