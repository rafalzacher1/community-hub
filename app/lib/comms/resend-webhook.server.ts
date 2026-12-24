import { suppressEmail } from "./marketing-eligibility.server";

export type ResendWebhookEnv = {
	RESEND_WEBHOOK_SECRET?: string;
};

export function readResendWebhookSecret(env: unknown): string | undefined {
	if (!env || typeof env !== "object") return undefined;
	const secret = (env as ResendWebhookEnv).RESEND_WEBHOOK_SECRET;
	return typeof secret === "string" && secret.length > 0 ? secret : undefined;
}

function decodeSvixSecret(secret: string): Uint8Array {
	const raw = secret.startsWith("whsec_") ? secret.slice(6) : secret;
	const bin = atob(raw.padEnd(raw.length + ((4 - (raw.length % 4)) % 4), "="));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

async function hmacSha256Base64(key: Uint8Array, message: string): Promise<string> {
	const keyBytes = new Uint8Array(key);
	const cryptoKey = await crypto.subtle.importKey(
		"raw",
		keyBytes,
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message));
	let s = "";
	const bytes = new Uint8Array(sig);
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s);
}

export async function verifySvixWebhook(
	payload: string,
	headers: { id: string; timestamp: string; signature: string },
	secret: string,
): Promise<boolean> {
	const ts = Number(headers.timestamp);
	if (!Number.isFinite(ts)) return false;
	const age = Math.abs(Date.now() / 1000 - ts);
	if (age > 60 * 15) return false;
	const key = decodeSvixSecret(secret);
	const signed = `${headers.id}.${headers.timestamp}.${payload}`;
	const expected = await hmacSha256Base64(key, signed);
	const parts = headers.signature.split(" ");
	for (const part of parts) {
		const [version, sig] = part.split(",");
		if (version !== "v1" || !sig) continue;
		if (sig === expected) return true;
	}
	return false;
}

export type WebhookProcessResult =
	| { ok: true; duplicate?: boolean }
	| { ok: false; error: string; status: number };

type ResendEvent = {
	type?: string;
	created_at?: string;
	data?: {
		email_id?: string;
		to?: string | string[];
		email?: string;
		bounce?: { type?: string };
	};
};

function eventEmail(data: ResendEvent["data"]): string | null {
	if (!data) return null;
	if (typeof data.email === "string") return data.email.toLowerCase();
	const to = data.to;
	if (typeof to === "string") return to.toLowerCase();
	if (Array.isArray(to) && typeof to[0] === "string") return to[0].toLowerCase();
	return null;
}

export async function processResendWebhook(
	db: D1Database,
	payload: string,
	opts: { eventId: string; env: unknown },
): Promise<WebhookProcessResult> {
	const existing = await db
		.prepare(`SELECT event_id FROM email_webhook_events WHERE event_id = ? LIMIT 1`)
		.bind(opts.eventId)
		.first<{ event_id: string }>();
	if (existing) return { ok: true, duplicate: true };

	let parsed: ResendEvent;
	try {
		parsed = JSON.parse(payload) as ResendEvent;
	} catch {
		return { ok: false, error: "Invalid JSON", status: 400 };
	}

	const type = String(parsed.type ?? "");
	const email = eventEmail(parsed.data);
	const providerId = parsed.data?.email_id ?? null;
	const now = new Date().toISOString();

	if (type === "email.bounced" || type === "email.complained") {
		const status = type === "email.bounced" ? "bounced" : "complained";
		const reason = type === "email.bounced" ? "hard_bounce" : "complaint";
		if (providerId) {
			await db
				.prepare(
					`UPDATE deliveries SET status = ?, last_error = ?, sent_at = COALESCE(sent_at, ?)
           WHERE provider_message_id = ? AND status NOT IN ('bounced', 'complained')`,
				)
				.bind(status, type, now, providerId)
				.run();
		}
		if (email) {
			if (type === "email.complained") {
				await suppressEmail(db, email, reason);
			} else {
				const bounceType = parsed.data?.bounce?.type ?? "hard";
				if (String(bounceType).toLowerCase().includes("hard") || bounceType === "Permanent") {
					await suppressEmail(db, email, reason);
				}
			}
		}
	}

	await db
		.prepare(`INSERT INTO email_webhook_events (event_id, processed_at) VALUES (?, ?)`)
		.bind(opts.eventId, now)
		.run();

	return { ok: true };
}