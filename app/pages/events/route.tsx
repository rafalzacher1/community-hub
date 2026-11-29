import { Link } from "react-router";
import type { Route } from "./+types/route";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import {
	eventQualifiesForMemberList,
	loadEventViewerContext,
} from "../../lib/events/access.server";
import { listEventsRaw } from "../../lib/events/events.server";
import { formatEventInTimeZone } from "../../lib/events/format-display";

export function meta() {
	return [{ title: "Events" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const events = (await listEventsRaw(db)).filter((e) =>
		eventQualifiesForMemberList(session?.permissionUser ?? null, e, ctx),
	);
	return {
		events: events.map((e) => ({
			...e,
			startsAtDisplay: formatEventInTimeZone(e.startsAt, e.timezone),
		})),
	};
}

export default function EventsListPage({ loaderData }: Route.ComponentProps) {
	return (
		<main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
			<div className="flex items-center justify-between gap-4">
				<h1 className="text-2xl font-semibold text-gray-900">Events</h1>
				<Link to="/events/calendar" className="text-sm text-indigo-600">
					Calendar view
				</Link>
			</div>
			<ul className="mt-8 divide-y divide-gray-200">
				{loaderData.events.length === 0 ? (
					<li className="py-4 text-sm text-gray-500">No upcoming events.</li>
				) : (
					loaderData.events.map((e) => (
						<li key={e.id} className="py-4">
							<Link
								to={`/events/${e.slug}`}
								className="text-lg font-medium text-indigo-600 hover:text-indigo-500"
							>
								{e.title}
							</Link>
							<p className="mt-1 text-sm text-gray-600">
								{e.startsAtDisplay}
								{e.location ? ` · ${e.location}` : ""}
							</p>
						</li>
					))
				)}
			</ul>
		</main>
	);
}