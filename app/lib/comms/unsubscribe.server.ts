import { recordMarketingConsent } from "../consents.server";
import { consumePreferenceToken } from "./preference-tokens.server";

export type UnsubscribeResult =
	| { ok: true; email: string; kind: "member" | "subscriber" | "both" }
	| { ok: false; code: string };

export async function processMarketingUnsubscribe(
	db: D1Database,
	raw: string,
	env: unknown,
): Promise<UnsubscribeResult> {
	const consumed = await consumePreferenceToken(db, raw, "marketing_unsubscribe", env);
	if (!consumed.ok) return { ok: false, code: consumed.code };
	const now = new Date().toISOString();
	let touchedMember = false;
	let touchedSubscriber = false;

	if (consumed.memberId != null) {
		await recordMarketingConsent(db, consumed.memberId, false, "one_click_unsubscribe");
		touchedMember = true;
	}
	if (consumed.subscriberId != null) {
		await db
			.prepare(`UPDATE subscribers SET unsubscribed_at = ?, updated_at = ? WHERE id = ?`)
			.bind(now, now, consumed.subscriberId)
			.run();
		touchedSubscriber = true;
	} else {
		const sub = await db
			.prepare(`SELECT id FROM subscribers WHERE LOWER(email) = ? LIMIT 1`)
			.bind(consumed.email.toLowerCase())
			.first<{ id: number }>();
		if (sub) {
			await db
				.prepare(`UPDATE subscribers SET unsubscribed_at = ?, updated_at = ? WHERE id = ?`)
				.bind(now, now, sub.id)
				.run();
			touchedSubscriber = true;
		}
	}

	const kind =
		touchedMember && touchedSubscriber ? "both" : touchedMember ? "member" : "subscriber";
	return { ok: true, email: consumed.email, kind };
}

export async function issueMarketingUnsubscribeLink(
	db: D1Database,
	input: { email: string; memberId?: number | null; subscriberId?: number | null },
	env: unknown,
	request: Request,
): Promise<string> {
	const { issuePreferenceToken } = await import("./preference-tokens.server");
	const { buildOrigin } = await import("../request-origin.server");
	const { raw } = await issuePreferenceToken(
		db,
		{
			kind: "marketing_unsubscribe",
			email: input.email,
			memberId: input.memberId ?? null,
			subscriberId: input.subscriberId ?? null,
			ttlSeconds: 365 * 24 * 60 * 60,
		},
		env,
	);
	return `${buildOrigin(request)}/email/unsubscribe?token=${encodeURIComponent(raw)}`;
}