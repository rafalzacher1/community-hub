import type { Route } from "./+types/$slug";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import {
	canManageEvent,
	canViewEvent,
	loadEventViewerContext,
} from "../../lib/events/access.server";
import { getEventBySlug } from "../../lib/events/events.server";
import { formatEventInTimeZone } from "../../lib/events/format-display";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) throw new Response("Not found", { status: 404 });
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const permUser = session?.permissionUser ?? null;
	if (!canViewEvent(permUser, event, ctx)) {
		throw new Response("Not found", { status: 404 });
	}
	return {
		event,
		startsAtDisplay: formatEventInTimeZone(event.startsAt, event.timezone),
		endsAtDisplay: event.endsAt
			? formatEventInTimeZone(event.endsAt, event.timezone)
			: null,
		canManage: permUser ? canManageEvent(permUser, event, ctx) : false,
	};
}

export default function EventDetailPage({ loaderData }: Route.ComponentProps) {
	const { event, canManage } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
			<h1 className="text-2xl font-semibold text-gray-900">{event.title}</h1>
			<p className="mt-1 text-sm text-gray-500 capitalize">
				{event.status} · {event.visibility}
			</p>
			<p className="mt-4 text-sm text-gray-700">
				{loaderData.startsAtDisplay}
				{loaderData.endsAtDisplay ? ` – ${loaderData.endsAtDisplay}` : ""} ({event.timezone})
			</p>
			{event.location && (
				<p className="mt-2 text-sm text-gray-700">Location: {event.location}</p>
			)}
			{event.onlineUrl && (
				<p className="mt-2 text-sm text-gray-700">
					Online:{" "}
					<a href={event.onlineUrl} className="text-indigo-600">
						{event.onlineUrl}
					</a>
				</p>
			)}
			{event.capacity != null && (
				<p className="mt-2 text-sm text-gray-600">Capacity: {event.capacity}</p>
			)}
			{event.description && (
				<div className="mt-6 whitespace-pre-wrap text-gray-800">{event.description}</div>
			)}
			{canManage && (
				<p className="mt-8 text-sm text-gray-500">
					Editors can manage this event from the dashboard.
				</p>
			)}
		</main>
	);
}