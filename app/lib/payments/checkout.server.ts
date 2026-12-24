import { getMembershipRecordById, getMembershipTypeById } from "../membership/status.server";
import { isFreePrice } from "./pricing.server";
import {
	attachCheckoutSession,
	createPendingPayment,
	type PaymentPurpose,
} from "./payments.server";
import {
	resolveStripeCheckoutTransport,
	type StripeCheckoutTransport,
} from "./stripe-transport.server";
import { getEventById } from "../events/events.server";
import { getTicketTypeById } from "../events/tickets.server";

export type CheckoutResult =
	| { ok: true; free: true }
	| { ok: true; free: false; checkoutUrl: string; paymentId: number }
	| { ok: false; error: string; code?: string };

function currencyCode(c: string): string {
	return (c || "GBP").toUpperCase();
}

export async function startMembershipRenewalCheckout(
	db: D1Database,
	env: unknown,
	input: Omit<Parameters<typeof startPaidMembershipCheckout>[2], "purpose">,
): Promise<CheckoutResult> {
	return startPaidMembershipCheckout(db, env, { ...input, purpose: "membership_renewal" });
}

export async function startPaidMembershipCheckout(
	db: D1Database,
	env: unknown,
	input: {
		memberId: number;
		membershipId: number;
		email: string;
		successUrl: string;
		cancelUrl: string;
		purpose: "membership_signup" | "membership_renewal";
		transport?: StripeCheckoutTransport;
	},
): Promise<CheckoutResult> {
	const record = await getMembershipRecordById(db, input.membershipId);
	if (!record || record.memberId !== input.memberId) {
		return { ok: false, error: "Membership not found." };
	}
	const type = await getMembershipTypeById(db, record.typeId);
	if (!type) return { ok: false, error: "Membership type not found." };
	if (isFreePrice(type.priceMinor)) return { ok: true, free: true };

	const amount = type.priceMinor!;
	const payment = await createPendingPayment(db, {
		memberId: input.memberId,
		membershipId: input.membershipId,
		amountMinor: amount,
		currency: currencyCode(type.currency),
		purpose: input.purpose,
	});
	if (!payment) return { ok: false, error: "Could not create payment." };

	const transport = input.transport ?? resolveStripeCheckoutTransport(env);
	const session = await transport.createCheckoutSession({
		paymentId: payment.id,
		successUrl: input.successUrl,
		cancelUrl: input.cancelUrl,
		customerEmail: input.email,
		lineItems: [
			{
				description:
					input.purpose === "membership_signup"
						? `Membership — ${type.name}`
						: `Membership renewal — ${type.name}`,
				amountMinor: amount,
				currency: currencyCode(type.currency),
			},
		],
		metadata: {
			purpose: input.purpose,
			membership_id: String(input.membershipId),
			member_id: String(input.memberId),
		},
	});
	if (!session.ok) return { ok: false, error: session.error };
	await attachCheckoutSession(db, payment.id, session.sessionId);
	return { ok: true, free: false, checkoutUrl: session.url, paymentId: payment.id };
}

export async function startEventTicketCheckout(
	db: D1Database,
	env: unknown,
	input: {
		memberId: number;
		eventId: number;
		ticketTypeId: number;
		email: string;
		successUrl: string;
		cancelUrl: string;
		transport?: StripeCheckoutTransport;
	},
): Promise<CheckoutResult> {
	const event = await getEventById(db, input.eventId);
	if (!event) return { ok: false, error: "Event not found." };
	const ticket = await getTicketTypeById(db, input.ticketTypeId);
	if (!ticket || ticket.eventId !== input.eventId) {
		return { ok: false, error: "Invalid ticket." };
	}
	if (isFreePrice(ticket.priceMinor)) return { ok: true, free: true };

	const amount = ticket.priceMinor!;
	const payment = await createPendingPayment(db, {
		memberId: input.memberId,
		amountMinor: amount,
		currency: currencyCode(ticket.currency),
		purpose: "event_ticket",
	});
	if (!payment) return { ok: false, error: "Could not create payment." };

	await db
		.prepare(`UPDATE payments SET receipt_json = ?, updated_at = ? WHERE id = ?`)
		.bind(
			JSON.stringify({ pending: { eventId: input.eventId, ticketTypeId: input.ticketTypeId } }),
			new Date().toISOString(),
			payment.id,
		)
		.run();

	const transport = input.transport ?? resolveStripeCheckoutTransport(env);
	const session = await transport.createCheckoutSession({
		paymentId: payment.id,
		successUrl: input.successUrl,
		cancelUrl: input.cancelUrl,
		customerEmail: input.email,
		lineItems: [
			{
				description: `${event.title} — ${ticket.name}`,
				amountMinor: amount,
				currency: currencyCode(ticket.currency),
			},
		],
		metadata: {
			purpose: "event_ticket",
			event_id: String(input.eventId),
			ticket_type_id: String(input.ticketTypeId),
			member_id: String(input.memberId),
		},
	});
	if (!session.ok) return { ok: false, error: session.error };
	await attachCheckoutSession(db, payment.id, session.sessionId);
	return { ok: true, free: false, checkoutUrl: session.url, paymentId: payment.id };
}