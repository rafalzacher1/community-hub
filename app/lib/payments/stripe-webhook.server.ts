import { activateMembership, getMembershipRecordById, getMembershipTypeById } from "../membership/status.server";
import { markMembershipRenewed } from "../membership/status.server";
import { memberRegisterBatch } from "../events/rsvp-capacity.server";
import { getEventById } from "../events/events.server";
import {
	getPaymentByCheckoutSession,
	getPaymentById,
	markPaymentFailed,
	markPaymentSucceeded,
	recordStripeEventId,
} from "./payments.server";
import { sendPaymentReceiptEmail } from "./receipt.server";
import { readStripeEnv } from "./stripe-transport.server";

export async function verifyStripeWebhookSignature(
	payload: string,
	signatureHeader: string | null,
	secret: string,
): Promise<boolean> {
	if (!signatureHeader || !secret) return false;
	const parts = Object.fromEntries(
		signatureHeader.split(",").map((p) => {
			const [k, v] = p.split("=");
			return [k, v];
		}),
	) as Record<string, string>;
	const t = parts.t;
	const v1 = parts.v1;
	if (!t || !v1) return false;
	const age = Math.abs(Date.now() / 1000 - Number(t));
	if (!Number.isFinite(age) || age > 60 * 15) return false;
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const expected = await crypto.subtle.sign(
		"HMAC",
		key,
		new TextEncoder().encode(`${t}.${payload}`),
	);
	const hex = [...new Uint8Array(expected)].map((b) => b.toString(16).padStart(2, "0")).join("");
	return hex === v1;
}

export type StripeWebhookResult =
	| { ok: true; duplicate?: boolean }
	| { ok: false; error: string; status: number };

type StripeEvent = {
	id: string;
	type: string;
	data?: { object?: Record<string, unknown> };
};

async function fulfillPayment(
	db: D1Database,
	paymentId: number,
	object: Record<string, unknown>,
): Promise<void> {
	const payment = await getPaymentById(db, paymentId);
	if (!payment) return;
	const receipt = {
		sessionId: object.id,
		paymentStatus: object.payment_status,
		amountTotal: object.amount_total,
		currency: object.currency,
	};
	const firstTime = await markPaymentSucceeded(db, paymentId, receipt);
	if (!firstTime) return;

	if (payment.purpose === "membership_signup" && payment.membershipId) {
		const record = await getMembershipRecordById(db, payment.membershipId);
		const type = record ? await getMembershipTypeById(db, record.typeId) : null;
		if (record?.status === "pending" && type && !type.requiresApproval) {
			await activateMembership(db, {
				membershipId: payment.membershipId,
				actorId: payment.memberId ?? null,
				reason: "stripe_checkout_completed",
			});
		}
	} else if (payment.purpose === "membership_renewal" && payment.membershipId) {
		await markMembershipRenewed(db, {
			membershipId: payment.membershipId,
			actorId: payment.memberId ?? 0,
			reason: "stripe_checkout_completed",
		});
	} else if (payment.purpose === "event_ticket" && payment.memberId) {
		const meta = (object.metadata ?? {}) as Record<string, string>;
		let eventId = Number(meta.event_id);
		let ticketTypeId = Number(meta.ticket_type_id);
		if (!Number.isInteger(eventId) && payment.receiptJson) {
			try {
				const pending = JSON.parse(payment.receiptJson) as {
					pending?: { eventId?: number; ticketTypeId?: number };
				};
				eventId = Number(pending.pending?.eventId);
				ticketTypeId = Number(pending.pending?.ticketTypeId);
			} catch {
				/* ignore */
			}
		}
		if (Number.isInteger(eventId) && Number.isInteger(ticketTypeId)) {
			const event = await getEventById(db, eventId);
			if (event) {
				await memberRegisterBatch(db, event, payment.memberId, ticketTypeId);
			}
		}
	}

	if (payment.memberId) {
		const email = typeof object.customer_email === "string" ? object.customer_email : undefined;
		await sendPaymentReceiptEmail(db, paymentId, email);
	}
}

async function handleFailedPayment(db: D1Database, paymentId: number): Promise<void> {
	const payment = await getPaymentById(db, paymentId);
	if (!payment) return;
	await markPaymentFailed(db, paymentId);
	if (
		payment.purpose === "membership_signup" &&
		payment.membershipId &&
		payment.memberId
	) {
		const record = await getMembershipRecordById(db, payment.membershipId);
		if (record?.status === "pending") {
			/* remains pending */
		}
	}
}

function paymentIdFromObject(obj: Record<string, unknown>): number | null {
	const md = (obj.metadata ?? {}) as Record<string, string>;
	const raw = md.payment_id ?? md.paymentId;
	const n = Number(raw);
	return Number.isInteger(n) ? n : null;
}

export async function processStripeWebhook(
	db: D1Database,
	payload: string,
	env: unknown,
	opts?: { skipSignature?: boolean; signatureHeader?: string | null },
): Promise<StripeWebhookResult> {
	const cfg = readStripeEnv(env);
	if (!opts?.skipSignature) {
		const secret = cfg.STRIPE_WEBHOOK_SECRET ?? "whsec_test_sandbox_secret";
		const ok = await verifyStripeWebhookSignature(
			payload,
			opts?.signatureHeader ?? null,
			secret,
		);
		if (!ok) return { ok: false, error: "Invalid signature", status: 401 };
	}

	let event: StripeEvent;
	try {
		event = JSON.parse(payload) as StripeEvent;
	} catch {
		return { ok: false, error: "Invalid JSON", status: 400 };
	}
	if (!event.id || !event.type) {
		return { ok: false, error: "Missing event id", status: 400 };
	}

	const obj = event.data?.object ?? {};
	let paymentId = paymentIdFromObject(obj);
	if (!paymentId && typeof obj.id === "string") {
		const bySession = await getPaymentByCheckoutSession(db, obj.id);
		paymentId = bySession?.id ?? null;
	}
	if (!paymentId) {
		// Record orphan events with payment_id 0 is invalid FK — skip idempotency insert
		return { ok: true };
	}

	const dup = await recordStripeEventId(db, paymentId, event.id, event.type, payload);
	if (dup === "duplicate") return { ok: true, duplicate: true };

	switch (event.type) {
		case "checkout.session.completed": {
			await fulfillPayment(db, paymentId, obj);
			break;
		}
		case "checkout.session.expired":
		case "payment_intent.payment_failed":
		case "invoice.payment_failed":
			await handleFailedPayment(db, paymentId);
			break;
		default:
			break;
	}

	return { ok: true };
}