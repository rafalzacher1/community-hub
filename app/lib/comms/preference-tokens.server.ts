import { hashAuthToken, readTokenPepper } from "../auth-tokens.server";

export type PreferenceTokenKind = "newsletter_confirm" | "marketing_unsubscribe";

function randomTokenRaw(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	let s = "";
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type IssuedPreferenceToken = { raw: string; expiresAt: string };

export async function issuePreferenceToken(
	db: D1Database,
	input: {
		kind: PreferenceTokenKind;
		email: string;
		memberId?: number | null;
		subscriberId?: number | null;
		ttlSeconds: number;
	},
	env: unknown,
): Promise<IssuedPreferenceToken> {
	const pepper = readTokenPepper(env);
	const raw = randomTokenRaw();
	const tokenHash = await hashAuthToken(raw, pepper);
	const expiresAt = new Date(Date.now() + input.ttlSeconds * 1000).toISOString();
	const now = new Date().toISOString();
	await db
		.prepare(
			`INSERT INTO preference_tokens (kind, token_hash, member_id, subscriber_id, email, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			input.kind,
			tokenHash,
			input.memberId ?? null,
			input.subscriberId ?? null,
			input.email.trim().toLowerCase(),
			expiresAt,
			now,
		)
		.run();
	return { raw, expiresAt };
}

export type ConsumedPreferenceToken =
	| {
			ok: true;
			kind: PreferenceTokenKind;
			email: string;
			memberId: number | null;
			subscriberId: number | null;
	  }
	| { ok: false; code: "invalid" | "expired" | "used" };

export async function consumePreferenceToken(
	db: D1Database,
	raw: string,
	kind: PreferenceTokenKind,
	env: unknown,
): Promise<ConsumedPreferenceToken> {
	const pepper = readTokenPepper(env);
	const tokenHash = await hashAuthToken(raw, pepper);
	const row = await db
		.prepare(
			`SELECT id, kind, email, member_id, subscriber_id, expires_at, used_at
       FROM preference_tokens WHERE token_hash = ? AND kind = ? LIMIT 1`,
		)
		.bind(tokenHash, kind)
		.first<{
			id: number;
			kind: string;
			email: string;
			member_id: number | null;
			subscriber_id: number | null;
			expires_at: string;
			used_at: string | null;
		}>();
	if (!row) return { ok: false, code: "invalid" };
	if (row.used_at) return { ok: false, code: "used" };
	if (Date.parse(row.expires_at) < Date.now()) return { ok: false, code: "expired" };
	const now = new Date().toISOString();
	await db
		.prepare(`UPDATE preference_tokens SET used_at = ? WHERE id = ?`)
		.bind(now, row.id)
		.run();
	return {
		ok: true,
		kind: row.kind as PreferenceTokenKind,
		email: String(row.email),
		memberId: row.member_id != null ? Number(row.member_id) : null,
		subscriberId: row.subscriber_id != null ? Number(row.subscriber_id) : null,
	};
}