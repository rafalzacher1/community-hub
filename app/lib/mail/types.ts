export type OutboundEmail = {
	to: string;
	subject: string;
	text: string;
	html?: string;
	category?: string;
	headers?: Record<string, string>;
};

export type MailSendResult =
	| { ok: true; logId?: number }
	| { ok: false; error: string };

export interface MailTransport {
	send(db: D1Database, message: OutboundEmail): Promise<MailSendResult>;
}