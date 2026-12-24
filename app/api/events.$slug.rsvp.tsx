import type { Route } from "./+types/events.$slug.rsvp";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	loadOptionalCanSession,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import {
	canManageEvent,
	canViewEvent,
	loadEventViewerContext,
} from "../lib/events/access.server";
import { getEventBySlug } from "../lib/events/events.server";
import {
	notifyWaitlistPromotion,
	sendGuestRsvpConfirmEmail,
} from "../lib/events/event-reminders.server";
import { resolvePublicSiteUrl } from "../lib/membership/reminders.server";
import {
	adminSetRegistrationStatus,
	cancelMemberRsvp,
	canGuestRsvp,
	canMemberRsvp,
	getMemberRegistration,
	getRegistrationById,
	getRegistrationCounts,
	guestRsvp,
	memberRsvp,
	registrationAuditSnapshot,
} from "../lib/events/rsvp.server";
import {
	listTicketTypesForEvent,
	getTicketTypeById,
	ticketRequiresPayment,
	upsertTicketType,
} from "../lib/events/tickets.server";

type Body =
	| { action: "rsvp"; ticketTypeId?: number | null }
	| { action: "cancel" }
	| { action: "guest_rsvp"; email: string; guestName?: string; ticketTypeId?: number | null }
	| { action: "admin_set_status"; registrationId: number; status: "going" | "waitlisted" | "cancelled" }
	| {
			action: "upsert_ticket";
			id?: number;
			name: string;
			capacity?: number | null;
			memberOnly?: boolean;
			priceMinor?: number | null;
	  };

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) return jsonError("Not found", 404);
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadEventViewerContext(db, session?.dbUser.id ?? null);
	const permUser = session?.permissionUser ?? null;
	if (!canViewEvent(permUser, event, ctx)) return jsonError("Not found", 404);

	const tickets = await listTicketTypesForEvent(db, event.id);
	const counts = await getRegistrationCounts(db, event.id);
	const myRegistration =
		session?.dbUser.id != null
			? await getMemberRegistration(db, event.id, session.dbUser.id)
			: null;

	return jsonResponse({
		eventId: event.id,
		tickets,
		counts,
		myRegistration,
		canMemberRsvp: canMemberRsvp(permUser, event, ctx),
		canGuestRsvp: canGuestRsvp(event),
		canManage: permUser ? canManageEvent(permUser, event, ctx) : false,
	});
}

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) return jsonError("Not found", 404);
	const env = readAuditEnv(context.cloudflare?.env);

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	const baseUrl = await resolvePublicSiteUrl(db);

	if (body.action === "guest_rsvp") {
		if (!canGuestRsvp(event)) return jsonError("Guest RSVP not available.", 403);
		const email = String(body.email ?? "")
			.trim()
			.toLowerCase();
		if (!email.includes("@")) return jsonError("Valid email required.", 400);
		const ticketTypeId =
			body.ticketTypeId != null ? Number(body.ticketTypeId) : null;
		const result = await guestRsvp(
			db,
			event,
			email,
			body.guestName ?? null,
			Number.isInteger(ticketTypeId) ? ticketTypeId : null,
		);
		if (!result.ok) return jsonError(result.error, 400);
		const confirmUrl = `${baseUrl.replace(/\/$/, "")}/events/confirm-rsvp?token=${encodeURIComponent(result.confirmToken ?? "")}`;
		await sendGuestRsvpConfirmEmail(db, {
			toEmail: email,
			eventTitle: event.title,
			eventStartsAt: event.startsAt,
			eventTimezone: event.timezone,
			confirmUrl,
		});
		return jsonResponse({
			registration: result.registration,
			confirmUrl,
		});
	}

	const session = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadEventViewerContext(db, session.dbUser.id);
	const { dbUser: actor, permissionUser } = session;

	if (body.action === "rsvp") {
		if (!canMemberRsvp(permissionUser, event, ctx)) {
			return jsonError("You cannot RSVP to this event.", 403);
		}
		const ticketTypeId =
			body.ticketTypeId != null ? Number(body.ticketTypeId) : null;
		if (Number.isInteger(ticketTypeId)) {
			const ticket = await getTicketTypeById(db, ticketTypeId!);
			if (ticket && ticketRequiresPayment(ticket)) {
				return jsonResponse(
					{
						error: "Paid ticket requires checkout.",
						code: "requires_checkout",
					},
					402,
				);
			}
		}
		const result = await memberRsvp(
			db,
			event,
			actor.id,
			Number.isInteger(ticketTypeId) ? ticketTypeId : null,
		);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_RSVP_CREATED,
				entityType: "event_registration",
				entityId: result.registration.id,
				after: registrationAuditSnapshot(result.registration),
			},
			env,
		);
		return jsonResponse({ registration: result.registration });
	}

	if (body.action === "cancel") {
		const mine = await getMemberRegistration(db, event.id, actor.id);
		if (!mine) return jsonError("No registration found.", 404);
		if (mine.memberId !== actor.id) return jsonError("Forbidden", 403);
		const before = registrationAuditSnapshot(mine);
		const result = await cancelMemberRsvp(db, event, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_RSVP_CANCELLED,
				entityType: "event_registration",
				entityId: mine.id,
				before,
				after: registrationAuditSnapshot(result.registration),
			},
			env,
		);
		if (result.promotedRegistrationId) {
			await notifyWaitlistPromotion(db, event, result.promotedRegistrationId, baseUrl);
		}
		return jsonResponse({ registration: result.registration });
	}

	if (!canManageEvent(permissionUser, event, ctx)) {
		return jsonError("Forbidden", 403);
	}

	if (body.action === "admin_set_status") {
		const registrationId = Number(body.registrationId);
		if (!Number.isInteger(registrationId)) return jsonError("Invalid registration.", 400);
		const regBefore = await getRegistrationById(db, registrationId);
		const result = await adminSetRegistrationStatus(
			db,
			event,
			registrationId,
			body.status,
		);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_RSVP_ADMIN_CHANGED,
				entityType: "event_registration",
				entityId: registrationId,
				before: registrationAuditSnapshot(regBefore),
				after: registrationAuditSnapshot(result.registration),
			},
			env,
		);
		if (result.promotedRegistrationId) {
			await notifyWaitlistPromotion(db, event, result.promotedRegistrationId, baseUrl);
		}
		return jsonResponse({ registration: result.registration });
	}

	if (body.action === "upsert_ticket") {
		const result = await upsertTicketType(db, event.id, {
			id: body.id,
			name: String(body.name ?? ""),
			capacity: body.capacity ?? null,
			memberOnly: body.memberOnly,
			priceMinor: body.priceMinor ?? null,
		});
		if (!result.ok) return jsonError(result.error, 400);
		return jsonResponse({ id: result.id });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;