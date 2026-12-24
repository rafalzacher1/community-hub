import { AuditAction, writeAudit } from "../audit.server";
import type { AuditHashEnv } from "../audit.server";
import { transitionStatus } from "../membership/status.server";
import { getPaymentById } from "./payments.server";

export type RecordRefundInput = {
	paymentId: number;
	amountMinor: number;
	reason: string;
	lapseMembership?: boolean;
	cancelRegistration?: boolean;
	actorId: number;
};

export async function recordPaymentRefund(
	db: D1Database,
	input: RecordRefundInput,
	auditEnv: AuditHashEnv = {},
): Promise<{ ok: true } | { ok: false; error: string }> {
	const payment = await getPaymentById(db, input.paymentId);
	if (!payment) return { ok: false, error: "Payment not found." };
	if (input.amountMinor <= 0 || input.amountMinor > payment.amountMinor) {
		return { ok: false, error: "Invalid refund amount." };
	}
	const now = new Date().toISOString();
	const newRefunded = payment.refundedAmountMinor + input.amountMinor;
	const newStatus =
		newRefunded >= payment.amountMinor ? "refunded" : "partially_refunded";

	await db
		.prepare(
			`UPDATE payments SET refunded_amount_minor = ?, refund_reason = ?, refunded_at = ?,
       status = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(newRefunded, input.reason, now, newStatus, now, payment.id)
		.run();

	if (input.lapseMembership && payment.membershipId) {
		await transitionStatus(db, {
			membershipId: payment.membershipId,
			toStatus: "lapsed",
			reason: "payment_refunded",
			actorId: input.actorId,
		});
	}

	if (input.cancelRegistration && payment.registrationId) {
		await db
			.prepare(
				`UPDATE event_registrations SET status = 'cancelled', updated_at = ? WHERE id = ?`,
			)
			.bind(now, payment.registrationId)
			.run();
	}

	await writeAudit(
		db,
		{
			actorId: input.actorId,
			action: AuditAction.PAYMENT_REFUNDED,
			entityType: "payment",
			entityId: payment.id,
			after: {
				amountMinor: input.amountMinor,
				reason: input.reason,
				lapseMembership: input.lapseMembership,
				cancelRegistration: input.cancelRegistration,
			},
		},
		auditEnv,
	);

	return { ok: true };
}