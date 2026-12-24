export type PaymentPurpose =
	| "membership_signup"
	| "membership_renewal"
	| "event_ticket";

export type PaymentRow = {
	id: number;
	memberId: number | null;
	membershipId: number | null;
	registrationId: number | null;
	provider: string | null;
	providerRef: string | null;
	amountMinor: number;
	currency: string;
	status: string;
	purpose: PaymentPurpose | null;
	stripeCheckoutSessionId: string | null;
	receiptJson: string | null;
	refundedAmountMinor: number;
	refundReason: string | null;
	refundedAt: string | null;
	createdAt: string;
	updatedAt: string;
};

function mapPayment(row: Record<string, unknown>): PaymentRow {
	return {
		id: Number(row.id),
		memberId: row.member_id != null ? Number(row.member_id) : null,
		membershipId: row.membership_id != null ? Number(row.membership_id) : null,
		registrationId: row.registration_id != null ? Number(row.registration_id) : null,
		provider: row.provider != null ? String(row.provider) : null,
		providerRef: row.provider_ref != null ? String(row.provider_ref) : null,
		amountMinor: Number(row.amount_minor),
		currency: String(row.currency ?? "GBP"),
		status: String(row.status),
		purpose: row.purpose != null ? (String(row.purpose) as PaymentPurpose) : null,
		stripeCheckoutSessionId:
			row.stripe_checkout_session_id != null
				? String(row.stripe_checkout_session_id)
				: null,
		receiptJson: row.receipt_json != null ? String(row.receipt_json) : null,
		refundedAmountMinor: Number(row.refunded_amount_minor ?? 0),
		refundReason: row.refund_reason != null ? String(row.refund_reason) : null,
		refundedAt: row.refunded_at != null ? String(row.refunded_at) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

export async function getPaymentById(db: D1Database, id: number): Promise<PaymentRow | null> {
	const row = await db
		.prepare(`SELECT * FROM payments WHERE id = ? LIMIT 1`)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? mapPayment(row) : null;
}

export async function getPaymentByCheckoutSession(
	db: D1Database,
	sessionId: string,
): Promise<PaymentRow | null> {
	const row = await db
		.prepare(`SELECT * FROM payments WHERE stripe_checkout_session_id = ? LIMIT 1`)
		.bind(sessionId)
		.first<Record<string, unknown>>();
	return row ? mapPayment(row) : null;
}

export type CreatePaymentInput = {
	memberId: number;
	membershipId?: number | null;
	registrationId?: number | null;
	amountMinor: number;
	currency: string;
	purpose: PaymentPurpose;
};

export async function createPendingPayment(
	db: D1Database,
	input: CreatePaymentInput,
): Promise<PaymentRow | null> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`INSERT INTO payments (
        member_id, membership_id, registration_id, provider, amount_minor, currency,
        status, purpose, created_at, updated_at
      ) VALUES (?, ?, ?, 'stripe', ?, ?, 'pending', ?, ?, ?)`,
		)
		.bind(
			input.memberId,
			input.membershipId ?? null,
			input.registrationId ?? null,
			input.amountMinor,
			input.currency,
			input.purpose,
			now,
			now,
		)
		.run();
	const id = Number(res.meta.last_row_id);
	return id ? getPaymentById(db, id) : null;
}

export async function attachCheckoutSession(
	db: D1Database,
	paymentId: number,
	sessionId: string,
): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE payments SET stripe_checkout_session_id = ?, provider_ref = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(sessionId, sessionId, now, paymentId)
		.run();
}

export async function markPaymentSucceeded(
	db: D1Database,
	paymentId: number,
	receipt: Record<string, unknown>,
): Promise<boolean> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`UPDATE payments SET status = 'succeeded', receipt_json = ?, updated_at = ?
       WHERE id = ? AND status != 'succeeded'`,
		)
		.bind(JSON.stringify(receipt), now, paymentId)
		.run();
	return (res.meta.changes ?? 0) > 0;
}

export async function markPaymentFailed(db: D1Database, paymentId: number): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(`UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ?`)
		.bind(now, paymentId)
		.run();
}

export async function listPaymentsForAdmin(db: D1Database, limit = 100): Promise<PaymentRow[]> {
	const res = await db
		.prepare(`SELECT * FROM payments ORDER BY id DESC LIMIT ?`)
		.bind(limit)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map(mapPayment);
}

export async function listPaymentsForMember(
	db: D1Database,
	memberId: number,
): Promise<PaymentRow[]> {
	const res = await db
		.prepare(
			`SELECT * FROM payments WHERE member_id = ? ORDER BY id DESC LIMIT 50`,
		)
		.bind(memberId)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map(mapPayment);
}

export async function recordStripeEventId(
	db: D1Database,
	paymentId: number,
	stripeEventId: string,
	eventType: string,
	payload: string,
): Promise<"inserted" | "duplicate"> {
	try {
		const now = new Date().toISOString();
		await db
			.prepare(
				`INSERT INTO payment_events (payment_id, payload, stripe_event_id, event_type, received_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
			)
			.bind(paymentId, payload, stripeEventId, eventType, now, now)
			.run();
		return "inserted";
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		if (msg.includes("UNIQUE") || msg.includes("unique")) return "duplicate";
		const existing = await db
			.prepare(`SELECT id FROM payment_events WHERE stripe_event_id = ? LIMIT 1`)
			.bind(stripeEventId)
			.first();
		if (existing) return "duplicate";
		throw err;
	}
}