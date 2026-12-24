/**
 * Public newsletter signup (double opt-in via MailTransport).
 */

import { startNewsletterSignup, type NewsletterSignupResult } from "../comms/newsletter.server";

export type SubscribeResult = NewsletterSignupResult;

export async function subscribe(
	db: D1Database,
	email: string,
	request: Request,
	env: unknown,
): Promise<SubscribeResult> {
	return startNewsletterSignup(db, email, request, env);
}