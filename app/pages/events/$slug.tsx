import { useState } from "react";
import type { Route } from "./+types/$slug";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import {
	canManageEvent,
	canViewEvent,
	loadEventViewerContext,
} from "../../lib/events/access.server";
import { getEventBySlug } from "../../lib/events/events.server";
import { formatEventInTimeZone } from "../../lib/events/format-display";
import {
	canGuestRsvp,
	canMemberRsvp,
	getMemberRegistration,
	getRegistrationCounts,
} from "../../lib/events/rsvp.server";
import { listTicketTypesForEvent } from "../../lib/events/tickets.server";
import type { EventRegistrationRow, TicketTypeRow } from "../../lib/events/types";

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
	const tickets = await listTicketTypesForEvent(db, event.id);
	const myRegistration =
		session?.dbUser.id != null
			? await getMemberRegistration(db, event.id, session.dbUser.id)
			: null;
	const counts = canManageEvent(permUser, event, ctx)
		? await getRegistrationCounts(db, event.id)
		: null;
	return {
		event,
		slug: params.slug,
		startsAtDisplay: formatEventInTimeZone(event.startsAt, event.timezone),
		endsAtDisplay: event.endsAt
			? formatEventInTimeZone(event.endsAt, event.timezone)
			: null,
		canManage: permUser ? canManageEvent(permUser, event, ctx) : false,
		canMemberRsvp: canMemberRsvp(permUser, event, ctx),
		canGuestRsvp: canGuestRsvp(event),
		tickets,
		myRegistration,
		counts,
		isLoggedIn: Boolean(session),
	};
}

export default function EventDetailPage({ loaderData }: Route.ComponentProps) {
	const {
		event,
		slug,
		canMemberRsvp,
		canGuestRsvp,
		tickets,
		myRegistration: initialReg,
		counts,
		canManage,
		isLoggedIn,
	} = loaderData;
	const [myRegistration, setMyRegistration] = useState<EventRegistrationRow | null>(initialReg);
	const [message, setMessage] = useState("");
	const [guestEmail, setGuestEmail] = useState("");
	const [guestName, setGuestName] = useState("");
	const [busy, setBusy] = useState(false);

	const post = async (payload: Record<string, unknown>) => {
		setBusy(true);
		setMessage("");
		try {
			const res = await fetch(`/api/events/${slug}/rsvp`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json()) as {
				error?: string;
				registration?: EventRegistrationRow;
				confirmUrl?: string;
			};
			if (!res.ok) {
				setMessage(data.error ?? "Request failed");
				return;
			}
			if (data.registration) setMyRegistration(data.registration);
			if (data.confirmUrl) setMessage("Check your email to confirm your RSVP.");
			else setMessage("Saved.");
		} finally {
			setBusy(false);
		}
	};

	const freeTickets = tickets.filter((t) => !t.priceMinor || t.priceMinor <= 0);
	const paidTickets = tickets.filter((t) => t.priceMinor != null && t.priceMinor > 0);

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
			{canManage && counts && (
				<p className="mt-2 text-sm text-gray-600">
					Attendees: {counts.going} · Waitlist: {counts.waitlisted}
				</p>
			)}
			{event.description && (
				<div className="mt-6 whitespace-pre-wrap text-gray-800">{event.description}</div>
			)}

			{paidTickets.length > 0 && (
				<div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
					Some ticket types require payment. Choose a paid ticket and complete checkout when you RSVP.
				</div>
			)}

			<section className="mt-8 space-y-4 border-t pt-6">
				<h2 className="text-lg font-medium text-gray-900">RSVP</h2>
				{message && <p className="text-sm text-gray-700">{message}</p>}

				{myRegistration && (
					<p className="text-sm text-gray-700 capitalize">
						You are {myRegistration.status}
						{myRegistration.waitlistPosition != null
							? ` (waitlist #${myRegistration.waitlistPosition})`
							: ""}
						.
						{isLoggedIn && (
							<button
								type="button"
								className="ml-3 text-indigo-600"
								disabled={busy}
								onClick={() => void post({ action: "cancel" })}
							>
								Cancel RSVP
							</button>
						)}
					</p>
				)}

				{!myRegistration && canMemberRsvp && isLoggedIn && (
					<button
						type="button"
						disabled={busy}
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm text-white"
						onClick={() => void post({ action: "rsvp" })}
					>
						Register
					</button>
				)}

				{!myRegistration && canGuestRsvp && !isLoggedIn && (
					<div className="space-y-2">
						<input
							className="block w-full rounded-md border-gray-300 text-sm"
							placeholder="Email"
							value={guestEmail}
							onChange={(e) => setGuestEmail(e.target.value)}
						/>
						<input
							className="block w-full rounded-md border-gray-300 text-sm"
							placeholder="Name (optional)"
							value={guestName}
							onChange={(e) => setGuestName(e.target.value)}
						/>
						<button
							type="button"
							disabled={busy}
							className="rounded-md bg-indigo-600 px-3 py-2 text-sm text-white"
							onClick={() =>
								void post({
									action: "guest_rsvp",
									email: guestEmail,
									guestName,
								})
							}
						>
							Register as guest
						</button>
					</div>
				)}

				{!myRegistration && !canMemberRsvp && !canGuestRsvp && (
					<p className="text-sm text-gray-500">
						Registration is not available for your account or this event.
					</p>
				)}

				{freeTickets.length > 0 && (
					<ul className="mt-4 text-sm text-gray-600">
						{freeTickets.map((t: TicketTypeRow) => (
							<li key={t.id}>{t.name} (free)</li>
						))}
					</ul>
				)}
			</section>

			<p className="mt-8 text-sm">
				<a
					href={`/api/events/${slug}/ics`}
					className="text-indigo-600"
					download={`${slug}.ics`}
				>
					Download calendar (.ics)
				</a>
			</p>
			{canManage && (
				<p className="mt-2 text-sm text-gray-500">
					Editors can manage this event from the{" "}
					<a href="/dashboard/events" className="text-indigo-600">
						dashboard
					</a>
					.
				</p>
			)}
		</main>
	);
}