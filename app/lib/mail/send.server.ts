import { devMailTransport } from "./dev-transport.server";
import type { MailTransport, OutboundEmail, MailSendResult } from "./types";

let transport: MailTransport = devMailTransport;

/** Test hook: replace transport without touching provider wiring (M9). */
export function setMailTransportForTests(next: MailTransport | null): void {
	transport = next ?? devMailTransport;
}

export async function sendMail(
	db: D1Database,
	message: OutboundEmail,
): Promise<MailSendResult> {
	return transport.send(db, message);
}