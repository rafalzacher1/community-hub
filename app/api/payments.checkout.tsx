import type { Route } from "./+types/payments.checkout";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { buildOrigin } from "../lib/request-origin.server";
import { markMembershipRenewed } from "../lib/membership/status.server";
import {
	startEventTicketCheckout,
	startPaidMembershipCheckout,
} from "../lib/payments/checkout.server";
import { memberRsvp } from "../lib/events/rsvp.server";
import { getEventBySlug } from "../lib/events/events.server";
import { getTicketTypeById, ticketRequiresPayment } from "../lib/events/tickets.server";

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"pay_membership_ticket",
	);
	const db = context.cloudflare.env.DB;
	const env = context.cloudflare.env;
	let body: {
		intent?: string;
		membershipId?: number;
		eventSlug?: string;
		ticketTypeId?: number;
	};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const origin = buildOrigin(request);

	if (body.intent === "membership_signup") {
		const membershipId = Number(body.membershipId);
		if (!Number.isInteger(membershipId)) return jsonError("membershipId required", 400);
		const checkout = await startPaidMembershipCheckout(db, env, {
			memberId: dbUser.id,
			membershipId,
			email: dbUser.email,
			purpose: "membership_signup",
			successUrl: `${origin}/dashboard/membership?paid=1`,
			cancelUrl: `${origin}/dashboard/membership?cancelled=1`,
		});
		if (!checkout.ok) return jsonError(checkout.error, 400);
		if (checkout.free) {
			return jsonResponse({ ok: true, free: true });
		}
		return jsonResponse({
			ok: true,
			checkoutUrl: checkout.checkoutUrl,
			paymentId: checkout.paymentId,
		});
	}

	if (body.intent === "membership_renewal") {
		const membershipId = Number(body.membershipId);
		if (!Number.isInteger(membershipId)) return jsonError("membershipId required", 400);
		const checkout = await startPaidMembershipCheckout(db, env, {
			memberId: dbUser.id,
			membershipId,
			email: dbUser.email,
			purpose: "membership_renewal",
			successUrl: `${origin}/dashboard/membership?paid=1`,
			cancelUrl: `${origin}/dashboard/membership?cancelled=1`,
		});
		if (!checkout.ok) return jsonError(checkout.error, 400);
		if (checkout.free) {
			const renewed = await markMembershipRenewed(db, {
				membershipId,
				actorId: dbUser.id,
				reason: "membership.member_renewed",
			});
			if (!renewed.ok) return jsonError(renewed.error, 400);
			return jsonResponse({ ok: true, free: true });
		}
		return jsonResponse({
			ok: true,
			checkoutUrl: checkout.checkoutUrl,
			paymentId: checkout.paymentId,
		});
	}

	if (body.intent === "event_ticket") {
		const slug = String(body.eventSlug ?? "");
		const ticketTypeId = Number(body.ticketTypeId);
		const event = await getEventBySlug(db, slug);
		if (!event) return jsonError("Event not found", 404);
		const ticket = await getTicketTypeById(db, ticketTypeId);
		if (!ticket) return jsonError("Ticket not found", 404);
		const checkout = await startEventTicketCheckout(db, env, {
			memberId: dbUser.id,
			eventId: event.id,
			ticketTypeId,
			email: dbUser.email,
			successUrl: `${origin}/events/${slug}?paid=1`,
			cancelUrl: `${origin}/events/${slug}?cancelled=1`,
		});
		if (!checkout.ok) return jsonError(checkout.error, 400);
		if (checkout.free) {
			const rsvp = await memberRsvp(db, event, dbUser.id, ticketTypeId);
			if (!rsvp.ok) return jsonError(rsvp.error, 400);
			return jsonResponse({ ok: true, free: true, registration: rsvp.registration });
		}
		return jsonResponse({
			ok: true,
			checkoutUrl: checkout.checkoutUrl,
			paymentId: checkout.paymentId,
			requiresPayment: ticketRequiresPayment(ticket),
		});
	}

	return jsonError("Unknown intent", 400);
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;