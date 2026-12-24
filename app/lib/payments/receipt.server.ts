import { sendMail } from "../mail/send.server";
import { getPaymentById } from "./payments.server";

function formatAmount(minor: number, currency: string): string {
	return `${(minor / 100).toFixed(2)} ${currency.toUpperCase()}`;
}

export async function sendPaymentReceiptEmail(
	db: D1Database,
	paymentId: number,
	toEmail?: string,
): Promise<void> {
	const payment = await getPaymentById(db, paymentId);
	if (!payment || payment.status !== "succeeded") return;
	let email = toEmail;
	if (!email && payment.memberId) {
		const row = await db
			.prepare(`SELECT email FROM members WHERE id = ?`)
			.bind(payment.memberId)
			.first<{ email: string }>();
		email = row?.email;
	}
	if (!email) return;

	const tpl = await db
		.prepare(`SELECT subject, body_md FROM email_templates WHERE key = 'payment_receipt' LIMIT 1`)
		.first<{ subject: string; body_md: string }>();
	const amount = formatAmount(payment.amountMinor, payment.currency);
	const subject = (tpl?.subject ?? "Payment receipt").replace(/\{\{amount\}\}/g, amount);
	const body = (tpl?.body_md ?? "Receipt for {{amount}} ref {{payment_id}}")
		.replace(/\{\{amount\}\}/g, amount)
		.replace(/\{\{payment_id\}\}/g, String(payment.id))
		.replace(/\{\{description\}\}/g, payment.purpose ?? "Payment");

	await sendMail(db, {
		to: email,
		subject,
		text: body,
		category: "payment_receipt",
	});
}