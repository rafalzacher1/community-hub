import { Link } from "react-router";
import type { Route } from "./+types/calendar";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import {
	eventQualifiesForMemberList,
	loadEventViewerContext,
} from "../../lib/events/access.server";
import { listEventsRaw } from "../../lib/events/events.server";
import { getZonedParts } from "../../lib/events/timezone.server";

export function meta() {
	return [{ title: "Events calendar" }];
}

function monthKey(d: Date, tz: string): string {
	const p = getZonedParts(d, tz);
	return `${p.year}-${String(p.month).padStart(2, "0")}`;
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	const ym = url.searchParams.get("month");
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const events = (await listEventsRaw(db)).filter((e) =>
		eventQualifiesForMemberList(session?.permissionUser ?? null, e, ctx),
	);
	const now = new Date();
	const defaultMonth = monthKey(now, "UTC");
	const activeMonth = ym && /^\d{4}-\d{2}$/.test(ym) ? ym : defaultMonth;
	const inMonth = events.filter(
		(e) => monthKey(new Date(e.startsAt), e.timezone) === activeMonth,
	);
	return { events: inMonth, month: activeMonth };
}

export default function EventsCalendarPage({ loaderData }: Route.ComponentProps) {
	const [y, m] = loaderData.month.split("-").map(Number);
	const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-GB", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	});
	return (
		<main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
			<div className="flex items-center justify-between gap-4">
				<h1 className="text-2xl font-semibold text-gray-900">Events — {label}</h1>
				<Link to="/events" className="text-sm text-indigo-600">
					List view
				</Link>
			</div>
			<ul className="mt-8 divide-y divide-gray-200">
				{loaderData.events.length === 0 ? (
					<li className="py-4 text-sm text-gray-500">No events this month.</li>
				) : (
					loaderData.events.map((e) => (
						<li key={e.id} className="py-4">
							<Link to={`/events/${e.slug}`} className="font-medium text-indigo-600">
								{e.title}
							</Link>
						</li>
					))
				)}
			</ul>
		</main>
	);
}