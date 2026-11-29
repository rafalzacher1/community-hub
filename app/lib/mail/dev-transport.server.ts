import type { MailSendResult, MailTransport, OutboundEmail } from "./types";

/** Local/dev transport: logs to console and appends a row to email_send_log (no external provider). */
export const devMailTransport: MailTransport = {
	async send(db: D1Database, message: OutboundEmail): Promise<MailSendResult> {
		const preview = message.text.slice(0, 500);
		console.info(
			`[mail:dev] to=${message.to} subject=${message.subject} category=${message.category ?? "general"}\n${preview}`,
		);
		try {
			const res = await db
				.prepare(
					`INSERT INTO email_send_log (to_email, subject, body_preview, category) VALUES (?, ?, ?, ?)`,
				)
				.bind(message.to, message.subject, preview, message.category ?? null)
				.run();
			const logId = res.meta?.last_row_id;
			return { ok: true, logId: typeof logId === "number" ? logId : undefined };
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			return { ok: false, error: msg };
		}
	},
};