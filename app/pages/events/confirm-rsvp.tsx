import type { Route } from "./+types/confirm-rsvp";
import { allowPublicContent } from "../../lib/auth.server";
import { getRegistrationByCheckinToken } from "../../lib/events/rsvp.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const url = new URL(request.url);
	const token = url.searchParams.get("token")?.trim() ?? "";
	if (!token) throw new Response("Invalid link", { status: 400 });
	const db = context.cloudflare.env.DB;
	const reg = await getRegistrationByCheckinToken(db, token);
	if (!reg) throw new Response("Not found", { status: 404 });
	return {
		eventTitle: reg.eventTitle,
		eventSlug: reg.eventSlug,
		status: reg.status,
		waitlistPosition: reg.waitlistPosition,
	};
}

export default function ConfirmGuestRsvpPage({ loaderData }: Route.ComponentProps) {
	const { eventTitle, status, waitlistPosition } = loaderData;
	return (
		<main className="mx-auto max-w-lg px-4 py-16">
			<h1 className="text-xl font-semibold text-gray-900">RSVP confirmed</h1>
			<p className="mt-4 text-gray-700">
				Your registration for <strong>{eventTitle}</strong> is confirmed.
			</p>
			<p className="mt-2 text-sm text-gray-600 capitalize">
				Status: {status}
				{status === "waitlisted" && waitlistPosition != null
					? ` (position ${waitlistPosition})`
					: ""}
			</p>
		</main>
	);
}