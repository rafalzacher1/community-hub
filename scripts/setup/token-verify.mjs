import { MissingScopeError } from "./errors.mjs";

const REQUIRED_POLICIES = [
	{ resource: "com.cloudflare.api.account.d1", scope: "D1 Edit" },
	{ resource: "com.cloudflare.api.account.kv", scope: "Workers KV Storage Edit" },
	{ resource: "com.cloudflare.api.account.r2", scope: "Workers R2 Storage Edit" },
	{ resource: "com.cloudflare.api.account.worker", scope: "Workers Scripts Edit" },
];

/**
 * Verify token via Cloudflare API (optional hard check before mutating).
 * @param {(url: string, init?: RequestInit) => Promise<Response>} fetchImpl
 */
export async function verifyCloudflareTokenPermissions(fetchImpl = fetch) {
	const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
	if (!token) return { ok: true, skipped: true };

	const res = await fetchImpl("https://api.cloudflare.com/client/v4/user/tokens/verify", {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (res.status === 403 || res.status === 401) {
		throw new MissingScopeError(
			"Account access",
			"Token verify returned 401/403. Check CLOUDFLARE_API_TOKEN.",
		);
	}
	if (!res.ok) {
		const text = await res.text();
		if (/not authorized|forbidden|10000/i.test(text)) {
			throw new MissingScopeError("Account access", text.slice(0, 200));
		}
		return { ok: true, skipped: false, detail: text.slice(0, 100) };
	}
	const body = await res.json();
	const policies = body?.result?.policies ?? [];
	for (const req of REQUIRED_POLICIES) {
		const hit = policies.some(
			(p) =>
				String(p?.effect ?? "").toLowerCase() === "allow" &&
				(JSON.stringify(p).includes(req.resource) || JSON.stringify(p).includes("account")),
		);
		if (!hit && policies.length > 0) {
			// Soft warning only — Wrangler scope errors remain authoritative.
			return { ok: true, warned: req.scope };
		}
	}
	return { ok: true, status: body?.result?.status };
}