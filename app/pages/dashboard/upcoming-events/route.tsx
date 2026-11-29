import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import {
	canViewEvent,
	loadEventViewerContext,
} from "../../../lib/events/access.server";
import { listEventsRaw } from "../../../lib/events/events.server";
import { formatEventInTimeZone } from "../../../lib/events/format-display";
import Button from "../../../components/ui/Button";

export function meta() {
	return [{ title: "Upcoming events" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser, permissionUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_qualifying_events",
	);
	const db = context.cloudflare.env.DB;
	const ctx = await loadEventViewerContext(db, dbUser.id);
	const now = Date.now();
	const upcoming = (await listEventsRaw(db))
		.filter(
			(e) =>
				e.status === "published" &&
				!e.archivedAt &&
				new Date(e.startsAt).getTime() >= now &&
				canViewEvent(permissionUser, e, ctx),
		)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	return {
		events: upcoming.map((e) => ({
			...e,
			startsAtDisplay: formatEventInTimeZone(e.startsAt, e.timezone),
		})),
	};
}

export default function UpcomingEventsPage({ loaderData }: Route.ComponentProps) {
	const [feedUrl, setFeedUrl] = useState<string | null>(null);
	const [feedMsg, setFeedMsg] = useState("");

	useEffect(() => {
		void (async () => {
			const res = await fetch("/api/calendar-token");
			if (res.ok) {
				const data = (await res.json()) as { feedUrl: string };
				setFeedUrl(data.feedUrl);
			}
		})();
	}, []);

	const regenerate = async () => {
		setFeedMsg("");
		const res = await fetch("/api/calendar-token", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "regenerate" }),
		});
		const data = (await res.json()) as { feedUrl?: string; error?: string };
		if (!res.ok) {
			setFeedMsg(data.error ?? "Failed to regenerate");
			return;
		}
		setFeedUrl(data.feedUrl ?? null);
		setFeedMsg("Feed URL regenerated. Old links no longer work.");
	};

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-6">
				<h2 className="text-base font-semibold text-gray-900">Upcoming events</h2>

				<section className="rounded-md border bg-gray-50 p-4 text-sm">
					<h3 className="font-medium text-gray-900">Personal calendar feed</h3>
					<p className="mt-1 text-gray-600">
						Subscribe in Google Calendar, Apple Calendar, or Outlook. Includes events you can
						see and events you have RSVP&apos;d to.
					</p>
					{feedUrl ? (
						<p className="mt-2 break-all font-mono text-xs text-gray-800">{feedUrl}</p>
					) : (
						<p className="mt-2 text-gray-500">Loading feed URL…</p>
					)}
					{feedMsg && <p className="mt-2 text-amber-800">{feedMsg}</p>}
					<Button type="button" className="mt-3" onClick={() => void regenerate()}>
						Regenerate feed URL
					</Button>
				</section>

				<ul className="divide-y rounded-md border">
					{loaderData.events.length === 0 ? (
						<li className="px-3 py-4 text-sm text-gray-500">
							No upcoming events for you.{" "}
							<Link to="/events" className="text-indigo-600">
								Browse all
							</Link>
						</li>
					) : (
						loaderData.events.map((e) => (
							<li key={e.id} className="px-3 py-3 text-sm">
								<Link to={`/events/${e.slug}`} className="font-medium text-indigo-600">
									{e.title}
								</Link>
								<p className="text-gray-600">{e.startsAtDisplay}</p>
							</li>
						))
					)}
				</ul>
			</div>
		</main>
	);
}