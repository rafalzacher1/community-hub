/**
 * Single-use expiring tokens stored hashed (email verification, password reset).
 */

export type AuthTokenKind = "email_verify" | "password_reset";

export type AuthTokenMetadata = {
	typeId?: number;
};

export type TokenPepperEnv = {
	AUTH_TOKEN_PEPPER?: string;
};

export function readTokenPepper(env: unknown): string {
	if (env && typeof env === "object") {
		const pepper = (env as TokenPepperEnv).AUTH_TOKEN_PEPPER;
		if (typeof pepper === "string" && pepper.trim()) return pepper.trim();
	}
	return "community-hub-dev-token-pepper-not-for-production";
}

export async function hashAuthToken(raw: string, pepper: string): Promise<string> {
	const payload = new TextEncoder().encode(`auth-token-v1\0${pepper}\0${raw}`);
	const digest = await crypto.subtle.digest("SHA-256", payload);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomTokenRaw(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	let s = "";
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type IssuedToken = {
	raw: string;
	expiresAt: string;
};

export async function issueAuthToken(
	db: D1Database,
	memberId: number,
	kind: AuthTokenKind,
	ttlSeconds: number,
	pepper: string,
	metadata?: AuthTokenMetadata,
): Promise<IssuedToken> {
	const raw = randomTokenRaw();
	const tokenHash = await hashAuthToken(raw, pepper);
	const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
	const metadataJson = metadata ? JSON.stringify(metadata) : null;
	await db
		.prepare(
			`INSERT INTO auth_tokens (member_id, kind, token_hash, metadata_json, expires_at) VALUES (?, ?, ?, ?, ?)`,
		)
		.bind(memberId, kind, tokenHash, metadataJson, expiresAt)
		.run();
	return { raw, expiresAt };
}

export type ConsumedToken =
	| {
			ok: true;
			memberId: number;
			metadata: AuthTokenMetadata;
	  }
	| { ok: false; code: "invalid" | "expired" | "used" };

export async function consumeAuthToken(
	db: D1Database,
	raw: string,
	kind: AuthTokenKind,
	pepper: string,
): Promise<ConsumedToken> {
	const tokenHash = await hashAuthToken(raw, pepper);
	const row = await db
		.prepare(
			`SELECT id, member_id, metadata_json, expires_at, used_at FROM auth_tokens
       WHERE token_hash = ? AND kind = ? LIMIT 1`,
		)
		.bind(tokenHash, kind)
		.first<{
			id: number;
			member_id: number;
			metadata_json: string | null;
			expires_at: string;
			used_at: string | null;
		}>();
	if (!row) return { ok: false, code: "invalid" };
	if (row.used_at) return { ok: false, code: "used" };
	if (Date.parse(row.expires_at) < Date.now()) return { ok: false, code: "expired" };
	const now = new Date().toISOString();
	await db
		.prepare(`UPDATE auth_tokens SET used_at = ? WHERE id = ?`)
		.bind(now, row.id)
		.run();
	let metadata: AuthTokenMetadata = {};
	if (row.metadata_json) {
		try {
			metadata = JSON.parse(row.metadata_json) as AuthTokenMetadata;
		} catch {
			metadata = {};
		}
	}
	return { ok: true, memberId: Number(row.member_id), metadata };
}