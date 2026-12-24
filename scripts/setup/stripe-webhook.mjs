import { assertStripeKeysAllowed } from "./stripe-keys.mjs";

/**
 * @param {string} secretKey
 * @param {string} webhookUrl
 * @param {(url: string, init?: RequestInit) => Promise<Response>} [fetchImpl]
 */
export async function ensureStripeWebhookEndpoint(secretKey, webhookUrl, fetchImpl = fetch) {
	const gate = assertStripeKeysAllowed({ STRIPE_SECRET_KEY: secretKey });
	if (!gate.ok) throw new Error(gate.error);

	const listRes = await fetchImpl("https://api.stripe.com/v1/webhook_endpoints?limit=100", {
		headers: { Authorization: `Bearer ${secretKey}` },
	});
	if (!listRes.ok) {
		const body = await listRes.text();
		throw new Error(`Stripe list webhooks failed (${listRes.status}): ${body.slice(0, 200)}`);
	}
	const list = await listRes.json();
	const existing = (list.data ?? []).find((ep) => ep?.url === webhookUrl);
	if (existing?.secret) {
		return { action: "reuse", endpointId: existing.id, signingSecret: existing.secret };
	}

	const params = new URLSearchParams();
	params.append("url", webhookUrl);
	params.append("enabled_events[]", "checkout.session.completed");
	params.append("enabled_events[]", "checkout.session.async_payment_failed");
	params.append("enabled_events[]", "invoice.payment_failed");

	const createRes = await fetchImpl("https://api.stripe.com/v1/webhook_endpoints", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${secretKey}`,
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: params.toString(),
	});
	if (!createRes.ok) {
		const body = await createRes.text();
		throw new Error(`Stripe create webhook failed (${createRes.status}): ${body.slice(0, 200)}`);
	}
	const created = await createRes.json();
	return {
		action: "create",
		endpointId: created.id,
		signingSecret: created.secret,
	};
}

/**
 * @param {ReturnType<import('./wrangler-exec.mjs').createWranglerClient>} client
 * @param {{ dryRun: boolean, log: (msg: string) => void, workerUrl: string, fetchImpl?: typeof fetch }} ctx
 */
export async function setupStripeOptional(client, ctx) {
	const skip =
		process.env.SETUP_SKIP_STRIPE === "yes" ||
		(!process.env.SETUP_STRIPE_SECRET_KEY?.trim() && !process.env.STRIPE_SECRET_KEY?.trim());
	if (skip) {
		ctx.log("[skip] Stripe (set SETUP_STRIPE_SECRET_KEY to configure test-mode checkout).");
		return;
	}
	const secretKey =
		process.env.SETUP_STRIPE_SECRET_KEY?.trim() ?? process.env.STRIPE_SECRET_KEY?.trim() ?? "";
	const gate = assertStripeKeysAllowed({
		STRIPE_SECRET_KEY: secretKey,
		STRIPE_PUBLISHABLE_KEY: process.env.SETUP_STRIPE_PUBLISHABLE_KEY,
		STRIPE_ALLOW_LIVE: process.env.STRIPE_ALLOW_LIVE,
		SETUP_STRIPE_ALLOW_LIVE: process.env.SETUP_STRIPE_ALLOW_LIVE,
	});
	if (!gate.ok) throw new Error(gate.error);

	const webhookUrl = `${ctx.workerUrl.replace(/\/$/, "")}/api/webhooks/stripe`;
	if (ctx.dryRun) {
		ctx.log(`[plan] Would store STRIPE_SECRET_KEY via wrangler secret put (value not printed).`);
		ctx.log(`[plan] Would find-or-create Stripe webhook for ${webhookUrl}`);
		ctx.log("[plan] Would store STRIPE_WEBHOOK_SECRET via wrangler secret put (value not printed).");
		return;
	}

	ctx.log("Storing STRIPE_SECRET_KEY (not printed)…");
	client.secretPut("STRIPE_SECRET_KEY", secretKey, { dryRun: false });
	const pub = process.env.SETUP_STRIPE_PUBLISHABLE_KEY?.trim();
	if (pub) {
		ctx.log("Storing STRIPE_PUBLISHABLE_KEY (not printed)…");
		client.secretPut("STRIPE_PUBLISHABLE_KEY", pub, { dryRun: false });
	}

	const result = await ensureStripeWebhookEndpoint(
		secretKey,
		webhookUrl,
		ctx.fetchImpl,
	);
	ctx.log(
		result.action === "reuse"
			? `Reusing existing Stripe webhook ${result.endpointId}`
			: `Created Stripe webhook ${result.endpointId}`,
	);
	ctx.log("Storing STRIPE_WEBHOOK_SECRET (not printed)…");
	client.secretPut("STRIPE_WEBHOOK_SECRET", result.signingSecret, { dryRun: false });
}

/**
 * @param {string} secretKey
 * @param {string} endpointId
 * @param {(url: string, init?: RequestInit) => Promise<Response>} [fetchImpl]
 */
export async function deleteStripeWebhookEndpoint(secretKey, endpointId, fetchImpl = fetch) {
	const r = await fetchImpl(`https://api.stripe.com/v1/webhook_endpoints/${endpointId}`, {
		method: "DELETE",
		headers: { Authorization: `Bearer ${secretKey}` },
	});
	return r.ok;
}