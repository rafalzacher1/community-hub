import { sendMail } from "../mail/send.server";
import { buildOrigin } from "../request-origin.server";
import { issuePreferenceToken } from "./preference-tokens.server";

export type NewsletterSignupResult =
	| { ok: true; message: string }
	| { ok: false; error: string };

const PENDING_MESSAGE =
	"Thanks! Check your inbox and click the confirmation link to finish subscribing.";

export async function startNewsletterSignup(
	db: D1Database,
	email: string,
	request: Request,
	env: unknown,
): Promise<NewsletterSignupResult> {
	const normalized = email.trim().toLowerCase();
	if (!normalized || !normalized.includes("@")) {
		return { ok: false, error: "A valid email is required." };
	}

	const existing = await db
		.prepare(`SELECT id, confirmed_at, unsubscribed_at FROM subscribers WHERE email = ?`)
		.bind(normalized)
		.first<{ id: number; confirmed_at: string | null; unsubscribed_at: string | null }>();

	let subscriberId: number;
	const now = new Date().toISOString();

	if (existing) {
		if (existing.confirmed_at && !existing.unsubscribed_at) {
			return { ok: false, error: "This email is already subscribed." };
		}
		await db
			.prepare(
				`UPDATE subscribers SET confirmed_at = NULL, unsubscribed_at = NULL, updated_at = ? WHERE id = ?`,
			)
			.bind(now, existing.id)
			.run();
		subscriberId = Number(existing.id);
	} else {
		const res = await db
			.prepare(
				`INSERT INTO subscribers (email, created_at, updated_at) VALUES (?, ?, ?)`,
			)
			.bind(normalized, now, now)
			.run();
		subscriberId = Number(res.meta.last_row_id);
	}

	const { raw } = await issuePreferenceToken(
		db,
		{
			kind: "newsletter_confirm",
			email: normalized,
			subscriberId,
			ttlSeconds: 7 * 24 * 60 * 60,
		},
		env,
	);

	const origin = buildOrigin(request);
	const confirmUrl = `${origin}/newsletter/confirm?token=${encodeURIComponent(raw)}`;
	const tpl = await db
		.prepare(`SELECT subject, body_md FROM email_templates WHERE key = 'newsletter_confirm' LIMIT 1`)
		.bind()
		.first<{ subject: string; body_md: string }>();
	const subject = tpl?.subject ?? "Confirm your newsletter subscription";
	const body =
		(tpl?.body_md ?? "Confirm: {{confirm_url}}").replace(/\{\{confirm_url\}\}/g, confirmUrl) +
		`\n\nUnsubscribe: ${origin}/email/unsubscribe?token={{unsub_token}}`;

	const unsub = await issuePreferenceToken(
		db,
		{
			kind: "marketing_unsubscribe",
			email: normalized,
			subscriberId,
			ttlSeconds: 365 * 24 * 60 * 60,
		},
		env,
	);
	const bodyFinal = body.replace(/\{\{unsub_token\}\}/g, unsub.raw);

	await sendMail(db, {
		to: normalized,
		subject,
		text: bodyFinal,
		category: "newsletter_confirm",
	});

	return { ok: true, message: PENDING_MESSAGE };
}

export type ConfirmNewsletterResult =
	| { ok: true; email: string }
	| { ok: false; code: string };

export async function confirmNewsletterToken(
	db: D1Database,
	raw: string,
	env: unknown,
): Promise<ConfirmNewsletterResult> {
	const { consumePreferenceToken } = await import("./preference-tokens.server");
	const consumed = await consumePreferenceToken(db, raw, "newsletter_confirm", env);
	if (!consumed.ok) return { ok: false, code: consumed.code };
	const now = new Date().toISOString();
	if (consumed.subscriberId != null) {
		await db
			.prepare(`UPDATE subscribers SET confirmed_at = ?, updated_at = ? WHERE id = ?`)
			.bind(now, now, consumed.subscriberId)
			.run();
	}
	return { ok: true, email: consumed.email };
}