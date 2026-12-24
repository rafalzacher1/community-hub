import { getLatestMarketingConsent, MARKETING_CONSENT_PURPOSE } from "../consents.server";

export async function isEmailSuppressed(db: D1Database, email: string): Promise<boolean> {
	const row = await db
		.prepare(`SELECT 1 AS x FROM email_suppressions WHERE email = ? LIMIT 1`)
		.bind(email.trim().toLowerCase())
		.first<{ x: number }>();
	return row != null;
}

export async function suppressEmail(
	db: D1Database,
	email: string,
	reason: string,
): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(
			`INSERT INTO email_suppressions (email, reason, created_at)
       VALUES (?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET reason = excluded.reason`,
		)
		.bind(email.trim().toLowerCase(), reason, now)
		.run();
}

/** Member eligible for marketing at send/enqueue time (consent + not suppressed). */
export async function memberEligibleForMarketingSend(
	db: D1Database,
	memberId: number,
	email: string,
): Promise<boolean> {
	if (await isEmailSuppressed(db, email)) return false;
	const consent = await getLatestMarketingConsent(db, memberId);
	return consent?.granted === true;
}

/** Subscriber eligible (confirmed, not unsubscribed, not suppressed). */
export async function subscriberEligibleForMarketingSend(
	db: D1Database,
	subscriberId: number,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT email, confirmed_at, unsubscribed_at FROM subscribers WHERE id = ? LIMIT 1`,
		)
		.bind(subscriberId)
		.first<{
			email: string;
			confirmed_at: string | null;
			unsubscribed_at: string | null;
		}>();
	if (!row?.confirmed_at || row.unsubscribed_at) return false;
	if (await isEmailSuppressed(db, row.email)) return false;
	return true;
}

export { MARKETING_CONSENT_PURPOSE };