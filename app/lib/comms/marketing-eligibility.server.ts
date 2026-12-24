import { MARKETING_CONSENT_PURPOSE } from "../consents.server";

/** Latest marketing consent row is granted. */
export async function memberHasMarketingConsent(
	db: D1Database,
	memberId: number,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT granted FROM consents WHERE member_id = ? AND purpose = ?
       ORDER BY at DESC LIMIT 1`,
		)
		.bind(memberId, MARKETING_CONSENT_PURPOSE)
		.first<{ granted: number }>();
	return Boolean(row?.granted);
}

/** Confirmed newsletter subscriber still opted in. */
export function subscriberIsMailable(row: {
	confirmed_at: string | null;
	unsubscribed_at: string | null;
}): boolean {
	return row.confirmed_at != null && row.unsubscribed_at == null;
}
